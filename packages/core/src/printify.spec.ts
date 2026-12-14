import { createHmac } from 'crypto';
import {
  buildPrintifyOrderPayload,
  mapPrintifyStatus,
  parsePrintifyOrder,
  parseShippingResponse,
  PrintifyProvider,
  PrintProviderError,
  splitName,
  verifyPrintifySignature,
} from './printify';

const shipping = {
  recipientName: 'Jana Nováková',
  line1: 'Main St 1',
  city: 'Austin',
  state: 'TX',
  zip: '78701',
  country: 'us',
  phone: '+1 512 555 0100',
};

const item = {
  variantId: '12345',
  blueprintId: 282,
  printProviderId: 99,
  quantity: 2,
  printAreas: { front: 'https://files.example.com/a.jpg' },
};

describe('Printify payload', () => {
  it('builds an order with print provider, blueprint, files and address', () => {
    const payload = buildPrintifyOrderPayload({ externalId: 'order-1', email: 'a@b.cz', items: [item], shipping });
    expect(payload.external_id).toBe('order-1');
    expect(payload.line_items).toEqual([
      {
        blueprint_id: 282,
        print_provider_id: 99,
        variant_id: 12345,
        quantity: 2,
        external_id: 'order-1-1',
        print_areas: { front: 'https://files.example.com/a.jpg' },
      },
    ]);
    expect(payload.address_to).toMatchObject({
      first_name: 'Jana',
      last_name: 'Nováková',
      country: 'US',
      region: 'TX',
      email: 'a@b.cz',
    });
  });

  it('refuses non-HTTPS print files and variants without blueprint ids', () => {
    expect(() =>
      buildPrintifyOrderPayload({
        externalId: 'o',
        email: 'a@b.cz',
        items: [{ ...item, printAreas: { front: 'http://localhost/a.jpg' } }],
        shipping,
      }),
    ).toThrow(PrintProviderError);
    expect(() =>
      buildPrintifyOrderPayload({ externalId: 'o', email: 'a@b.cz', items: [{ ...item, blueprintId: undefined }], shipping }),
    ).toThrow(/blueprint/);
  });

  it('splits names', () => {
    expect(splitName('Cher')).toEqual({ first_name: 'Cher', last_name: 'Cher' });
    expect(splitName(' Anna  Marie Smith ')).toEqual({ first_name: 'Anna', last_name: 'Marie Smith' });
  });
});

describe('Printify responses', () => {
  it('reads shipping in cents', () => {
    expect(parseShippingResponse({ standard: 1000, express: 5000 })).toMatchObject({ standard: 1000, express: 5000 });
    expect(() => parseShippingResponse({})).toThrow(PrintProviderError);
  });

  it('maps statuses', () => {
    expect(mapPrintifyStatus('on-hold')).toBe('provider_processing');
    expect(mapPrintifyStatus('in-production')).toBe('in_production');
    expect(mapPrintifyStatus('fulfilled')).toBe('shipped');
    expect(mapPrintifyStatus('canceled')).toBe('cancelled');
    expect(mapPrintifyStatus('something-new')).toBeUndefined();
  });

  it('takes tracking from the latest shipment and detects delivery', () => {
    const shipped = parsePrintifyOrder({
      status: 'in-production',
      shipments: [{ carrier: 'usps', number: '9400', url: 'https://t/9400', delivered_at: null }],
    });
    expect(shipped).toMatchObject({ mappedStatus: 'shipped', trackingNumber: '9400', trackingCarrier: 'usps' });
    const delivered = parsePrintifyOrder({
      status: 'fulfilled',
      shipments: [{ carrier: 'usps', number: '9400', url: 'https://t/9400', delivered_at: '2026-01-02' }],
    });
    expect(delivered.mappedStatus).toBe('delivered');
  });

  it('verifies webhook signatures', () => {
    const body = Buffer.from('{"type":"order:updated"}');
    const sig = createHmac('sha256', 'secret').update(body).digest('hex');
    expect(verifyPrintifySignature('secret', body, `sha256=${sig}`)).toBe(true);
    expect(verifyPrintifySignature('secret', body, 'sha256=00')).toBe(false);
    expect(verifyPrintifySignature('other', body, `sha256=${sig}`)).toBe(false);
  });
});

describe('PrintifyProvider HTTP', () => {
  const ok = (body: unknown) =>
    ({ ok: true, status: 200, headers: new Headers(), text: async () => JSON.stringify(body) }) as unknown as Response;

  it('creates the order, then sends it to production when enabled', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return ok(url.endsWith('/orders.json') ? { id: 'abc' } : {});
    }) as unknown as typeof fetch;
    const p = new PrintifyProvider({ apiToken: 't', shopId: '7', sendToProduction: true, fetchImpl });
    const res = await p.createOrder({ externalId: 'o1', email: 'a@b.cz', items: [item], shipping });
    expect(res.providerOrderId).toBe('abc');
    expect(calls.map((c) => c.url)).toEqual([
      'https://api.printify.com/v1/shops/7/orders.json',
      'https://api.printify.com/v1/shops/7/orders/abc/send_to_production.json',
    ]);
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer t');
    expect(headers['User-Agent']).toMatch(/SnapPrint/);
  });

  it('leaves the order on hold when sending to production is off', async () => {
    const urls: string[] = [];
    const fetchImpl = (async (url: string) => {
      urls.push(url);
      return ok({ id: 'abc' });
    }) as unknown as typeof fetch;
    const p = new PrintifyProvider({ apiToken: 't', shopId: '7', sendToProduction: false, fetchImpl });
    await p.createOrder({ externalId: 'o1', email: 'a@b.cz', items: [item], shipping });
    expect(urls).toHaveLength(1);
  });
});
