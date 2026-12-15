// Offline demo (EXPO_PUBLIC_DEMO=1): answers the app's API calls in the browser from
// demo/fixtures.json (recorded from a real server by scripts/make-demo-fixtures.mjs).
// Nothing is sent anywhere; orders move through the statuses on a timer.
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import type { EditorState } from '@snapprint/shared';
import { composePreview } from './compose';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fx = require('./fixtures.json');

type Json = Record<string, any>;
const now = () => new Date().toISOString();
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

const sources = new Map<string, string>([[fx.sample.originalKey, fx.sample.previewUrl]]);
// The demo starts as a guest with nothing saved. Signing in "finds" an existing account with
// an earlier design, an address and an order; creating an account starts empty.
const addresses: Json[] = [];
const designs: Json[] = [];
const orders: Json[] = [];
let user: Json = guestUser();

function guestUser(): Json {
  return { id: 'demo-guest', email: null, isGuest: true, name: '', role: 'guest', createdAt: now(), updatedAt: now() };
}

function needAccount() {
  if (user.isGuest) {
    const error: any = new Error('Sign in or create an account to continue');
    error.isAxiosError = true;
    error.response = { status: 403, data: { statusCode: 403, code: 'ACCOUNT_REQUIRED', message: error.message } };
    throw error;
  }
}

function session() {
  return { user, tokens: { accessToken: 'demo', refreshToken: 'demo' } };
}
const templates: Json[] = fx.templates;
const variants = new Map<string, { variant: Json; product: Json }>();
for (const p of fx.products) for (const v of p.variants) variants.set(v.id, { variant: v, product: p });

/** Status of a demo order by its age after payment. */
const TIMELINE: Array<[number, string]> = [
  [0, 'paid'],
  [4, 'submitted_to_provider'],
  [10, 'in_production'],
  [25, 'shipped'],
  [60, 'delivered'],
];
function advance(order: Json) {
  if (!order.paidAt || order.status === 'cancelled') return;
  const age = (Date.now() - Date.parse(order.paidAt)) / 1000;
  for (const [after, status] of TIMELINE) {
    if (age < after || order.events.some((e: Json) => e.type === status || (status === 'paid' && e.type === 'payment_succeeded'))) continue;
    order.status = status;
    order.events.unshift({ id: uid(), type: status === 'paid' ? 'payment_succeeded' : status, payload: {}, createdAt: now() });
    if (status === 'shipped') {
      order.trackingNumber = 'DEMO' + order.id.slice(0, 6).toUpperCase();
      order.trackingCarrier = 'USPS';
      order.trackingUrl = null;
    }
  }
}

function fail(status: number, message: string): never {
  const error: any = new Error(message);
  error.isAxiosError = true;
  error.response = { status, data: { statusCode: status, message } };
  throw error;
}

function quote(body: Json) {
  const item = variants.get(body.productVariantId);
  if (!item) fail(400, 'Unknown product');
  const subtotal = item.variant.priceCents * body.quantity;
  const shipping = 499 + Math.max(0, body.quantity - 1) * 100;
  return { subtotalCents: subtotal, shippingCents: shipping, taxCents: 0, totalCents: subtotal + shipping, currency: 'usd', estimatedDays: 5 };
}

async function route(method: string, url: string, body: Json): Promise<unknown> {
  const [path, query = ''] = url.split('?');
  const params = new URLSearchParams(query);
  const seg = path.replace(/^\/+/, '').split('/');
  const key = `${method} /${seg[0]}`;

  switch (key) {
    case 'get /config':
      return fx.config;
    case 'post /auth':
      if (seg[1] === 'logout') {
        addresses.length = designs.length = orders.length = 0;
        user = guestUser();
        return {};
      }
      if (seg[1] === 'guest') {
        user = guestUser();
        return session();
      }
      if (seg[1] === 'login') {
        // An existing account: it already has an earlier design, an address and an order.
        if (!designs.includes(fx.design)) designs.push(fx.design);
        if (!addresses.length) addresses.push(fx.address);
        if (!orders.includes(fx.order)) orders.push(fx.order);
        user = { ...fx.user, email: body.email ?? fx.user.email, isGuest: false };
        return session();
      }
      // Sign-up: a new, empty account that keeps what the guest made.
      user = { ...fx.user, id: uid(), name: body.name ?? fx.user.name, email: body.email ?? fx.user.email, isGuest: false };
      return session();
    case 'get /users':
      return user;
    case 'patch /users':
      return Object.assign(user, body);
    case 'get /templates': {
      const category = params.get('category');
      return templates.filter((t) => (category ? t.category === category : t.category !== 'sticker'));
    }
    case 'get /products':
      return seg[1] ? fx.products.find((p: Json) => p.id === seg[1]) : fx.products;
    case 'get /addresses':
      needAccount();
      return seg[1] ? addresses.find((a) => a.id === seg[1]) : addresses;
    case 'post /addresses': {
      needAccount();
      const address = { ...body, id: uid(), isDefault: addresses.length === 0 || !!body.isDefault, createdAt: now() };
      if (address.isDefault) addresses.forEach((a) => (a.isDefault = false));
      addresses.push(address);
      return address;
    }
    case 'patch /addresses': {
      needAccount();
      const a = addresses.find((x) => x.id === seg[1]) ?? fail(404, 'Not found');
      if (body.isDefault) addresses.forEach((x) => (x.isDefault = false));
      return Object.assign(a, body);
    }
    case 'delete /addresses':
      needAccount();
      addresses.splice(addresses.findIndex((a) => a.id === seg[1]), 1);
      return {};
    case 'post /designs': {
      if (seg[1] === 'preview') {
        const state = body.editorState as EditorState;
        const source = sources.get(state.sourceImageKey) ?? fail(400, 'Photo not found');
        return composePreview(state, source, (id) => templates.find((t) => t.id === id)?.overlayUrl, (key) => sources.get(key));
      }
      const state = body.editorState as EditorState;
      const preview = await composePreview(
        state,
        sources.get(state.sourceImageKey) ?? '',
        (id) => templates.find((t) => t.id === id)?.overlayUrl,
        (key) => sources.get(key),
      );
      const design = { id: uid(), editorState: state, previewUrl: preview.image, createdAt: now() };
      designs.unshift(design);
      return design;
    }
    case 'get /designs':
      return seg[1] ? designs.find((d) => d.id === seg[1]) : designs;
    case 'patch /designs': {
      const d = designs.find((x) => x.id === seg[1]) ?? fail(404, 'Not found');
      return Object.assign(d, body);
    }
    case 'delete /designs':
      designs.splice(designs.findIndex((d) => d.id === seg[1]), 1);
      return {};
    case 'post /orders':
      needAccount();
      if (seg[1] === 'quote') return quote(body);
      if (seg[2] === 'cancel') {
        const o = orders.find((x) => x.id === seg[1]) ?? fail(404, 'Not found');
        o.status = 'cancelled';
        return o;
      }
      break;
    case 'get /orders':
      needAccount();
      orders.forEach(advance);
      return seg[1] ? orders.find((o) => o.id === seg[1]) ?? fail(404, 'Order not found') : orders;
    case 'post /payments': {
      needAccount();
      if (seg[1] === 'create-intent') {
        const q = quote(body);
        const item = variants.get(body.productVariantId)!;
        const address = addresses.find((a) => a.id === body.addressId) ?? fail(400, 'Choose an address');
        const design = designs.find((d) => d.id === body.designId);
        const order = {
          id: uid(), status: 'pending_payment', quantity: body.quantity, ...q,
          trackingNumber: null, trackingUrl: null, trackingCarrier: null,
          shippingSnapshot: { recipientName: address.recipientName, line1: address.line1, line2: address.line2, city: address.city, state: address.state, zip: address.zip, country: address.country, phone: address.phone },
          productVariant: { ...item.variant, catalogItem: { title: item.product.title, type: item.product.type } },
          design: { previewUrl: design?.previewUrl ?? null },
          events: [{ id: uid(), type: 'created', payload: {}, createdAt: now() }],
          createdAt: now(),
        };
        orders.unshift(order);
        return { clientSecret: null, orderId: order.id, amountCents: q.totalCents, currency: 'usd', paymentMode: 'mock' };
      }
      if (seg[1] === 'mock-confirm') {
        const o = orders.find((x) => x.id === body.orderId) ?? fail(404, 'Not found');
        o.paidAt = now();
        advance(o);
        return o;
      }
      break;
    }
  }
  fail(404, `Demo has no answer for ${method.toUpperCase()} ${path}`);
}

export const demoAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
  const body = typeof config.data === 'string' ? JSON.parse(config.data || '{}') : config.data ?? {};
  await new Promise((r) => setTimeout(r, 150)); // feels like a network
  const data = await route((config.method ?? 'get').toLowerCase(), config.url ?? '/', body);
  return { data, status: 200, statusText: 'OK', headers: {}, config };
};

/** Demo "upload": keeps the photo in the browser. */
export async function demoUpload(uri: string): Promise<Json> {
  const key = `images/demo/${uid()}.jpg`;
  sources.set(key, uri);
  const size = await new Promise<{ width: number; height: number }>((resolve) => {
    if (typeof window === 'undefined') return resolve({ width: 0, height: 0 });
    const img = new window.Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 0, height: 0 });
    setTimeout(() => resolve({ width: 0, height: 0 }), 3000);
    img.src = uri;
  });
  return { originalKey: key, previewKey: key, previewUrl: uri, ...size };
}

/** The sample photo, so the demo can be tried without choosing a file. */
export const demoSamplePhoto: { uri: string; mimeType: string } = { uri: fx.sample.previewUrl, mimeType: 'image/jpeg' };

/** More sample photos, for trying collages in the demo. */
export const demoSamplePhotos: { uri: string; mimeType: string }[] = [
  demoSamplePhoto,
  ...((fx as { extraSamples?: string[] }).extraSamples ?? []).map((uri) => ({ uri, mimeType: 'image/jpeg' })),
];
