import { createHmac, timingSafeEqual } from 'crypto';
import type {
  IPrintProvider,
  OrderStatus,
  ProviderLineItemRef,
  ProviderOrderRequest,
  ProviderOrderResponse,
  ProviderOrderStatus,
  ProviderProduct,
  ProviderShippingRate,
  ShippingSnapshot,
} from '@snapprint/shared';

export class PrintProviderError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly body?: unknown,
    /** false = retrying will not help (bad request, auth). */
    public readonly retryable = true,
  ) {
    super(message);
  }
}

export interface PrintifyOptions {
  apiToken: string;
  shopId: string;
  baseUrl?: string;
  userAgent?: string;
  /** Call send_to_production right after the order is created. */
  sendToProduction?: boolean;
  fetchImpl?: typeof fetch;
}

/**
 * Printify API v1 client implementing our provider interface.
 * Docs: https://developers.printify.com/
 */
export class PrintifyProvider implements IPrintProvider {
  readonly name = 'printify';
  private baseUrl: string;
  private fetchImpl: typeof fetch;

  constructor(private opts: PrintifyOptions) {
    this.baseUrl = (opts.baseUrl || 'https://api.printify.com/v1').replace(/\/+$/, '');
    this.fetchImpl = opts.fetchImpl || fetch;
  }

  private async request<T = any>(method: string, path: string, body?: unknown): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${this.opts.apiToken}`,
          'Content-Type': 'application/json;charset=utf-8',
          // Printify requires a User-Agent on every request.
          'User-Agent': this.opts.userAgent || 'SnapPrintPro/1.0 (NodeJS)',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await res.text();
      let json: any = undefined;
      try {
        json = text ? JSON.parse(text) : undefined;
      } catch {
        json = text;
      }
      if (res.ok) return json as T;
      const retryable = res.status === 429 || res.status >= 500;
      lastError = new PrintProviderError(
        `Printify ${method} ${path} failed with ${res.status}${errorSummary(json)}`,
        res.status,
        json,
        retryable,
      );
      if (!retryable) break;
      const retryAfter = Number(res.headers.get('retry-after')) || 2 ** attempt;
      await new Promise((r) => setTimeout(r, Math.min(retryAfter, 10) * 1000));
    }
    throw lastError;
  }

  /** Lists the blueprints of the Printify catalog (titles only; use the import script for variants). */
  async listCatalog(): Promise<ProviderProduct[]> {
    const blueprints = await this.request<any[]>('GET', '/catalog/blueprints.json');
    return (blueprints || []).map((b) => ({
      id: String(b.id),
      title: b.title,
      description: b.description || '',
      variants: [],
    }));
  }

  async listPrintProviders(blueprintId: number): Promise<Array<{ id: number; title: string }>> {
    return this.request('GET', `/catalog/blueprints/${blueprintId}/print_providers.json`);
  }

  async listVariants(blueprintId: number, printProviderId: number): Promise<any[]> {
    const res = await this.request<any>(
      'GET',
      `/catalog/blueprints/${blueprintId}/print_providers/${printProviderId}/variants.json`,
    );
    return Array.isArray(res) ? res : res?.variants || [];
  }

  async getShippingRates(
    address: ShippingSnapshot,
    items: Array<ProviderLineItemRef & { quantity: number }>,
  ): Promise<ProviderShippingRate> {
    const res = await this.request<any>('POST', `/shops/${this.opts.shopId}/orders/shipping.json`, {
      line_items: items.map((i) => lineItemRef(i, i.quantity)),
      address_to: addressTo(address),
    });
    return parseShippingResponse(res);
  }

  async createOrder(order: ProviderOrderRequest): Promise<ProviderOrderResponse> {
    const res = await this.request<any>(
      'POST',
      `/shops/${this.opts.shopId}/orders.json`,
      buildPrintifyOrderPayload(order),
    );
    const providerOrderId = String(res.id);
    if (this.opts.sendToProduction === true) {
      await this.sendToProduction(providerOrderId);
    }
    return { providerOrderId, status: 'submitted' };
  }

  async sendToProduction(providerOrderId: string): Promise<void> {
    await this.request('POST', `/shops/${this.opts.shopId}/orders/${providerOrderId}/send_to_production.json`);
  }

  /** Looks up an order we may already have created (idempotent retry after a crash). */
  async findOrderByExternalId(externalId: string): Promise<string | null> {
    // Orders are listed newest first; an order lost in a crash is among the recent ones.
    for (let page = 1; page <= 3; page++) {
      const res = await this.request<any>('GET', `/shops/${this.opts.shopId}/orders.json?limit=50&page=${page}`);
      const hit = (res?.data || []).find((o: any) => o.external_id === externalId);
      if (hit) return String(hit.id);
      if (!res?.data?.length || page >= (res.last_page || 1)) break;
    }
    return null;
  }

  async getOrderStatus(providerOrderId: string): Promise<ProviderOrderStatus> {
    const order = await this.request<any>('GET', `/shops/${this.opts.shopId}/orders/${providerOrderId}.json`);
    return parsePrintifyOrder(order);
  }

  async cancelOrder(providerOrderId: string): Promise<boolean> {
    try {
      await this.request('POST', `/shops/${this.opts.shopId}/orders/${providerOrderId}/cancel.json`);
      return true;
    } catch {
      return false;
    }
  }
}

/** Printify errors look like {"status":"error","code":8150,"message":"...","errors":{...}}. */
function errorSummary(body: any): string {
  if (!body || typeof body !== 'object') return '';
  const detail = body.errors?.reason || body.message || body.error;
  return detail ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`.slice(0, 300) : '';
}

// ---------------------------------------------------------------------------
// Pure helpers (unit tested)
// ---------------------------------------------------------------------------

export function splitName(full: string): { first_name: string; last_name: string } {
  const parts = full.trim().split(/\s+/);
  if (parts.length === 1) return { first_name: parts[0], last_name: parts[0] };
  return { first_name: parts[0], last_name: parts.slice(1).join(' ') };
}

export function addressTo(a: ShippingSnapshot, email?: string) {
  return {
    ...splitName(a.recipientName),
    ...(email ? { email } : {}),
    phone: a.phone,
    country: a.country.toUpperCase(),
    region: a.state || '',
    address1: a.line1,
    address2: a.line2 || '',
    city: a.city,
    zip: a.zip,
  };
}

function lineItemRef(i: ProviderLineItemRef, quantity: number) {
  if (!i.blueprintId || !i.printProviderId) {
    throw new PrintProviderError(
      `Variant ${i.variantId} has no Printify blueprint / print provider id. Run the catalog import script.`,
      undefined,
      undefined,
      false,
    );
  }
  return {
    blueprint_id: i.blueprintId,
    print_provider_id: i.printProviderId,
    variant_id: Number(i.variantId),
    quantity,
  };
}

export function buildPrintifyOrderPayload(order: ProviderOrderRequest) {
  if (!order.items.length) throw new PrintProviderError('Order has no items', undefined, undefined, false);
  return {
    external_id: order.externalId,
    label: order.label || order.externalId.slice(0, 8),
    line_items: order.items.map((item, idx) => {
      const areas = Object.entries(item.printAreas);
      if (!areas.length) throw new PrintProviderError('Line item has no print file', undefined, undefined, false);
      for (const [, url] of areas) {
        if (!/^https:\/\//.test(url)) {
          throw new PrintProviderError(
            'Print file URLs must be public HTTPS URLs that Printify can download',
            undefined,
            undefined,
            false,
          );
        }
      }
      return {
        ...lineItemRef(item, item.quantity),
        external_id: `${order.externalId}-${idx + 1}`,
        print_areas: item.printAreas,
      };
    }),
    shipping_method: 1,
    send_shipping_notification: false,
    address_to: addressTo(order.shipping, order.email),
  };
}

/** Shipping endpoint returns integer cents per method, e.g. {"standard": 1000, "express": 5000}. */
export function parseShippingResponse(res: any): ProviderShippingRate {
  const standard = Number(res?.standard);
  if (!Number.isFinite(standard)) {
    throw new PrintProviderError('Printify returned no standard shipping rate', undefined, res, false);
  }
  const express = Number(res?.express);
  return {
    standard: Math.round(standard),
    express: Number.isFinite(express) ? Math.round(express) : undefined,
    estimatedDays: 7,
  };
}

const STATUS_MAP: Record<string, OrderStatus> = {
  pending: 'provider_processing',
  'on-hold': 'provider_processing',
  'payment-not-received': 'provider_processing',
  'sending-to-production': 'provider_processing',
  'in-production': 'in_production',
  'partially-fulfilled': 'in_production',
  fulfilled: 'shipped',
  shipped: 'shipped',
  delivered: 'delivered',
  canceled: 'cancelled',
  cancelled: 'cancelled',
  'has-issues': 'fulfillment_failed',
};

export function mapPrintifyStatus(status: string): OrderStatus | undefined {
  return STATUS_MAP[(status || '').toLowerCase()];
}

export function parsePrintifyOrder(order: any): ProviderOrderStatus {
  const shipments: any[] = Array.isArray(order?.shipments) ? order.shipments : [];
  const latest = shipments[shipments.length - 1];
  let mapped = mapPrintifyStatus(order?.status);
  if (shipments.length && (!mapped || mapped === 'in_production' || mapped === 'provider_processing')) {
    mapped = 'shipped';
  }
  if (shipments.length && shipments.every((s) => s.delivered_at)) mapped = 'delivered';
  return {
    status: order?.status,
    mappedStatus: mapped,
    trackingNumber: latest?.number || undefined,
    trackingUrl: latest?.url || undefined,
    trackingCarrier: latest?.carrier || undefined,
    deliveredAt: latest?.delivered_at || undefined,
  };
}

/** Verifies the X-Pfy-Signature header ("sha256=<hex hmac of body>"). */
export function verifyPrintifySignature(secret: string, rawBody: Buffer, header: string | undefined): boolean {
  if (!secret || !header) return false;
  const given = header.startsWith('sha256=') ? header.slice(7) : header;
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(given, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
