// Builds demo/fixtures.json for the offline demo (EXPO_PUBLIC_DEMO=1) from a running API
// in local test mode: catalog, frames and stickers, and one finished sample order.
// Usage: node scripts/make-demo-fixtures.mjs <sample-photo.jpg> [http://localhost:3000/api]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const sharp = require('sharp');
const [photoPath, base = 'http://localhost:3000/api'] = process.argv.slice(2);
if (!photoPath) throw new Error('Pass the sample photo path');

let token = '';
async function call(method, p, body, form) {
  const r = await fetch(base + p, {
    method,
    headers: { ...(form ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: form ?? (body ? JSON.stringify(body) : undefined),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`${method} ${p} ${r.status} ${JSON.stringify(j)}`);
  return j;
}
async function dataUri(url, max, format = 'png') {
  const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
  let img = sharp(buf).resize(max, max, { fit: 'inside', withoutEnlargement: true });
  img = format === 'png' ? img.png({ compressionLevel: 9, palette: true }) : img.jpeg({ quality: 82 });
  return `data:image/${format === 'png' ? 'png' : 'jpeg'};base64,${(await img.toBuffer()).toString('base64')}`;
}

const config = await call('GET', '/config');
if (config.paymentMode !== 'mock' || config.printProvider !== 'mock') throw new Error('Run the API in local test mode');
const auth = await call('POST', '/auth/signup', { email: `demo-${Date.now()}@example.com`, password: 'demo password 1', name: 'Jana Nováková' });
token = auth.tokens.accessToken;

const form = new FormData();
form.append('file', new Blob([fs.readFileSync(photoPath)], { type: 'image/jpeg' }), 'photo.jpg');
const upload = await call('POST', '/images/upload', null, form);
const all = [...(await call('GET', '/templates')), ...(await call('GET', '/templates?category=sticker'))];
const templates = [];
for (const t of all) {
  templates.push({
    id: t.id, name: t.name, category: t.category,
    overlayUrl: await dataUri(t.overlayUrl, t.category === 'sticker' ? 300 : 900),
    thumbnailUrl: await dataUri(t.thumbnailUrl, 160),
  });
}
const products = await call('GET', '/products');
const frame = all.find((t) => t.category !== 'sticker');
const sticker = all.find((t) => t.category === 'sticker' && /heart/i.test(t.name)) ?? all.find((t) => t.category === 'sticker');
const editorState = {
  sourceImageKey: upload.originalKey,
  filters: { brightness: 5, contrast: 10, saturation: 15, warmth: 25, vignette: 30, blur: 0 },
  preset: 'warm',
  overlays: [{ templateId: frame.id, opacity: 1, x: 0.5, y: 0.5, scale: 1, rotation: 0 }],
  stickers: [{ id: 's1', templateId: sticker.id, x: 0.82, y: 0.2, scale: 0.18, rotation: -12 }],
  texts: [{ id: 't1', text: 'Léto 2026', x: 0.5, y: 0.86, fontSize: 7, fontFamily: 'sans', color: '#ffffff', rotation: 0, shadow: true }],
  aspectRatio: '4:6',
  rotation: 0,
};
const design = await call('POST', '/designs', { editorState });
const address = await call('POST', '/addresses', {
  recipientName: 'Jana Nováková', line1: '1200 Congress Ave', city: 'Austin', state: 'TX', zip: '78701', country: 'US', phone: '5125550100',
});
const print = products.find((p) => p.type === 'print');
const variant = print.variants[0];
const intent = await call('POST', '/payments/create-intent', { designId: design.id, productVariantId: variant.id, quantity: 2, addressId: address.id });
await call('POST', '/payments/mock-confirm', { orderId: intent.orderId });

// Wait until the worker and the simulated printer have delivered it.
let order;
for (let i = 0; i < 60; i++) {
  order = await call('GET', `/orders/${intent.orderId}`);
  if (order.status === 'delivered') break;
  await new Promise((r) => setTimeout(r, 5000));
}
if (order.status !== 'delivered') throw new Error(`Sample order is still ${order.status}`);

const preview = await dataUri(order.design.previewUrl, 600, 'jpeg');
const fixtures = {
  config,
  user: auth.user,
  templates,
  products,
  address,
  sample: { ...upload, previewUrl: await dataUri(upload.previewUrl, 1400, 'jpeg') },
  design: { id: design.id, editorState, previewUrl: preview, createdAt: design.createdAt },
  order: { ...order, design: { previewUrl: preview } },
};
const out = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../demo/fixtures.json');
fs.writeFileSync(out, JSON.stringify(fixtures));
console.log(`Wrote ${out} (${Math.round(fs.statSync(out).size / 1024)} KB)`);
