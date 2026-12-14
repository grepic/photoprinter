import {
  ACTIVE_PROVIDER_STATUSES,
  JOBS,
  eventTypeFor,
  fulfilJobId,
  shouldApplyProviderStatus,
} from '@snapprint/core';
import type { OrderStatus } from '@snapprint/shared';
import { addEvent, Deps } from './deps';

/** Reads the order from the print provider and stores its status and tracking. */
export async function syncOrder(deps: Deps, orderId: string): Promise<string> {
  const order = await deps.prisma.order.findUnique({ where: { id: orderId } });
  if (!order?.providerOrderId) return 'not at the provider';
  const current = order.status as OrderStatus;
  if (!ACTIVE_PROVIDER_STATUSES.includes(current)) return `nothing to sync (status ${current})`;

  const remote = await deps.provider.getOrderStatus(order.providerOrderId);
  const data: {
    status?: OrderStatus;
    trackingNumber?: string;
    trackingUrl?: string;
    trackingCarrier?: string;
  } = {};
  if (remote.trackingNumber && remote.trackingNumber !== order.trackingNumber) {
    data.trackingNumber = remote.trackingNumber;
    data.trackingUrl = remote.trackingUrl;
    data.trackingCarrier = remote.trackingCarrier;
  }
  const next = remote.mappedStatus;
  if (next && shouldApplyProviderStatus(current, next)) data.status = next;
  if (!Object.keys(data).length) return `unchanged (${remote.status})`;

  await deps.prisma.order.update({ where: { id: orderId }, data });
  if (data.status) {
    await addEvent(deps, orderId, eventTypeFor(data.status), {
      providerStatus: remote.status,
      trackingNumber: data.trackingNumber ?? order.trackingNumber ?? undefined,
      carrier: data.trackingCarrier ?? order.trackingCarrier ?? undefined,
    });
  } else if (data.trackingNumber) {
    await addEvent(deps, orderId, 'note_added', { message: 'Tracking number updated', trackingNumber: data.trackingNumber });
  }
  return `${current} -> ${data.status ?? current}`;
}

/**
 * Periodic job: checks every order still on its way, and queues fulfilment for
 * paid orders whose job was lost (for example Redis was down when they were paid).
 */
export async function syncAll(deps: Deps): Promise<string> {
  const active = await deps.prisma.order.findMany({
    where: { status: { in: ACTIVE_PROVIDER_STATUSES }, providerOrderId: { not: null } },
    select: { id: true },
    take: 500,
    orderBy: { updatedAt: 'asc' },
  });
  let failed = 0;
  for (const { id } of active) {
    try {
      await syncOrder(deps, id);
    } catch (e) {
      failed++;
      deps.log(`Sync of order ${id} failed: ${(e as Error).message}`);
    }
  }

  const stuck = await deps.prisma.order.findMany({
    where: { status: 'paid', providerOrderId: null, paidAt: { lt: new Date(Date.now() - 5 * 60_000) } },
    select: { id: true },
    take: 100,
  });
  for (const { id } of stuck) {
    // Same job id as the API uses, so an order that is already queued is not queued twice.
    await deps.queue.add(JOBS.fulfil, { orderId: id }, { jobId: fulfilJobId(id), attempts: 6, backoff: { type: 'exponential', delay: 30_000 } });
  }
  // Guest sessions (photos edited without an account) that nobody has used for 45 days.
  // Their refresh token lasts 30 days, so nobody can come back to them.
  const { count: guests } = await deps.prisma.user.deleteMany({
    where: { role: 'guest', updatedAt: { lt: new Date(Date.now() - 45 * 24 * 3600_000) } },
  });
  return `synced ${active.length - failed}/${active.length}, re-queued ${stuck.length}, removed ${guests} old guests`;
}
