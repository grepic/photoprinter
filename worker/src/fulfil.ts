import {
  PrintProviderError,
  printTargetsOf,
  renderCalendarPages,
  buildCalendarPreviewPdf,
  renderDesign,
} from '@snapprint/core';
import {
  calendarDataSchema,
  editorStateSchema,
  type ProductVariantMetadata,
  type ProviderPlaceholder,
  type ShippingSnapshot,
} from '@snapprint/shared';
import { addEvent, Deps, parseJson, PermanentError } from './deps';

const PRINT_URL_TTL = 7 * 24 * 3600; // Printify downloads the files after the order is created

/**
 * Renders the print files of a paid order and submits it to the print provider.
 * Safe to run again: an order that already has a provider order id is left alone,
 * and the provider is asked first whether it already has the order.
 */
export async function fulfilOrder(deps: Deps, orderId: string): Promise<string> {
  const { prisma, storage, provider } = deps;
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { productVariant: { include: { catalogItem: true } }, design: true, user: true },
  });
  if (!order) return 'order not found';
  if (order.providerOrderId) return 'already submitted';
  if (!['paid', 'rendering'].includes(order.status)) return `skipped (status ${order.status})`;

  if (order.status === 'paid') {
    await prisma.order.updateMany({ where: { id: orderId, status: 'paid' }, data: { status: 'rendering' } });
    await addEvent(deps, orderId, 'rendering');
  }

  const meta = parseJson<ProductVariantMetadata>(order.productVariant.metadataJson, {});
  let targets: ProviderPlaceholder[];
  try {
    targets = printTargetsOf(meta);
  } catch (e) {
    throw new PermanentError((e as Error).message);
  }

  const files: Record<string, string> = {};
  const warnings: string[] = [];
  const put = async (name: string, body: Buffer, type = 'image/jpeg', ext = 'jpg') => {
    const key = `print-files/${orderId}/${name}.${ext}`;
    await storage.put(key, body, type);
    return key;
  };

  if (order.productVariant.catalogItem.type === 'calendar') {
    const parsed = calendarDataSchema.safeParse(parseJson(order.calendarDataJson, null));
    if (!parsed.success) throw new PermanentError('The calendar data of the order is missing or invalid');
    const data = parsed.data;
    const photos = await Promise.all(data.photos.map((key) => loadOrFail(deps, key)));
    const perPage = targets.length >= 13;
    if (!perPage && provider.name === 'printify') {
      throw new PermanentError(
        `The calendar variant has ${targets.length} print areas in Printify; 13 (cover + 12 months) are needed`,
      );
    }
    const pages = await renderCalendarPages({
      data,
      photos,
      pageSizes: perPage ? targets.slice(0, 13) : [targets[0]],
      includeGrid: !meta.printsCalendarGrid,
    });
    for (const [i, page] of pages.entries()) {
      const position = perPage ? targets[i].position : page.name;
      files[position] = await put(position, page.buffer);
    }
    // A PDF proof of all pages, for support and the admin panel.
    await put('proof', await buildCalendarPreviewPdf(pages), 'application/pdf', 'pdf');
  } else {
    const parsed = editorStateSchema.safeParse(parseJson(order.design.editorStateJson, null));
    if (!parsed.success) throw new PermanentError('The design of the order is invalid');
    const state = parsed.data;
    const source = await loadOrFail(deps, state.sourceImageKey);
    const layoutSources = new Map<string, Buffer>();
    for (const key of new Set(state.layout?.photos ?? [])) layoutSources.set(key, await loadOrFail(deps, key));
    const assets = await loadTemplateAssets(deps, state);
    for (const target of targets) {
      const result = await renderDesign({ source, layoutSources, editorState: state, assets, target });
      warnings.push(...result.warnings);
      files[target.position] = await put(target.position, result.buffer);
    }
  }

  await prisma.order.update({ where: { id: orderId }, data: { printFilesJson: JSON.stringify(files) } });
  await addEvent(deps, orderId, 'print_files_ready', { files: Object.keys(files), warnings });

  const printAreas: Record<string, string> = {};
  for (const [position, key] of Object.entries(files)) {
    const url = await storage.signedGetUrl(key, PRINT_URL_TTL);
    if (provider.name === 'printify' && !url.startsWith('https://')) {
      throw new PermanentError('Print files must be reachable over HTTPS for Printify (configure S3 storage)');
    }
    printAreas[position] = url;
  }

  // After a crash between "created at Printify" and "saved here", don't create the order twice.
  const existing = await provider.findOrderByExternalId(orderId);
  let providerOrderId = existing;
  if (!providerOrderId) {
    try {
      const created = await provider.createOrder({
        externalId: orderId,
        label: `SnapPrint ${orderId.slice(0, 8)}`,
        email: order.user.email ?? '', // orders need an account, so this is always set
        shipping: parseJson<ShippingSnapshot>(order.shippingSnapshotJson, {} as ShippingSnapshot),
        items: [
          {
            variantId: order.productVariant.providerVariantId,
            blueprintId: meta.blueprintId,
            printProviderId: meta.printProviderId,
            quantity: order.quantity,
            printAreas,
          },
        ],
      });
      providerOrderId = created.providerOrderId;
    } catch (e) {
      if (e instanceof PrintProviderError && !e.retryable) {
        throw new PermanentError(`The print provider refused the order: ${e.message}`);
      }
      throw e;
    }
  }

  await prisma.order.update({
    where: { id: orderId },
    data: { providerOrderId, status: 'submitted_to_provider', submittedAt: new Date(), failureReason: null },
  });
  await addEvent(deps, orderId, 'submitted_to_provider', { providerOrderId, recovered: Boolean(existing) });
  return `submitted as ${providerOrderId}`;
}

/** Puts an order aside for a person to look at; the customer sees "Needs attention". */
export async function markFulfilmentFailed(deps: Deps, orderId: string, reason: string) {
  const res = await deps.prisma.order.updateMany({
    where: { id: orderId, status: { in: ['paid', 'rendering'] }, providerOrderId: null },
    data: { status: 'fulfillment_failed', failureReason: reason.slice(0, 1000) },
  });
  if (res.count) await addEvent(deps, orderId, 'fulfillment_failed', { reason });
}

async function loadOrFail(deps: Deps, key: string): Promise<Buffer> {
  try {
    return await deps.storage.get(key);
  } catch {
    throw new PermanentError(`The photo ${key} is missing from storage`);
  }
}

async function loadTemplateAssets(
  deps: Deps,
  state: { overlays: Array<{ templateId: string }>; stickers: Array<{ templateId: string }> },
): Promise<Map<string, Buffer>> {
  const ids = [...new Set([...state.overlays, ...state.stickers].map((x) => x.templateId))];
  const assets = new Map<string, Buffer>();
  if (!ids.length) return assets;
  // Inactive templates still render: the customer already paid for this design.
  const templates = await deps.prisma.template.findMany({ where: { id: { in: ids } } });
  for (const id of ids) {
    const t = templates.find((x) => x.id === id);
    if (!t) throw new PermanentError(`Frame or sticker ${id} no longer exists`);
    assets.set(id, await loadOrFail(deps, t.overlayAssetKey));
  }
  return assets;
}
