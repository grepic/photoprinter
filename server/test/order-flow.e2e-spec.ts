/**
 * Whole flow against a real Postgres and Redis (DATABASE_URL / REDIS_URL from
 * the environment): sign up, upload a photo, design, address, quote, pay in
 * mock mode, render print files, submit to the mock provider, follow tracking.
 * Needs a migrated, seeded database: npm run prisma:deploy && npm run seed.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import sharp from 'sharp';
import request from 'supertest';
import { createPrintProvider, createStorage } from '@snapprint/core';
import { AppModule } from '../src/app.module';
import { fulfilOrder } from '../../worker/src/fulfil';
import { syncOrder } from '../../worker/src/sync';
import type { Deps } from '../../worker/src/deps';

process.env.MOCK_PROVIDER_STEP_SECONDS = '1';
process.env.STRIPE_SECRET_KEY = '';
process.env.PRINT_PROVIDER = 'mock';
process.env.STORAGE_PROVIDER = 'local';

describe('order flow (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const prisma = new PrismaClient();
  const email = `e2e-${Date.now()}@example.com`;
  let token = '';
  const auth = () => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    app.setGlobalPrefix('api');
    await app.init();
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      await prisma.order.deleteMany({ where: { userId: user.id } });
      await prisma.user.delete({ where: { id: user.id } });
    }
    await prisma.$disconnect();
    await app.close();
  });

  it('tells the app to use test payments', async () => {
    const res = await http.get('/api/config').expect(200);
    expect(res.body).toMatchObject({ paymentMode: 'mock', stripePublishableKey: null, printProvider: 'mock' });
  });

  it('validates input and rejects bad credentials', async () => {
    await http.post('/api/auth/signup').send({ email: 'nope', password: 'x', name: '' }).expect(400);
    await http.post('/api/auth/login').send({ email, password: 'whatever1' }).expect(401);
  });

  it('runs a whole order', async () => {
    // Account
    const signup = await http
      .post('/api/auth/signup')
      .send({ email: email.toUpperCase(), password: 'correct horse', name: 'Jana Tester' })
      .expect(201);
    token = signup.body.tokens.accessToken;
    expect(signup.body.user.email).toBe(email); // stored lower-case
    expect(signup.body.user.passwordHash).toBeUndefined();
    await http.post('/api/auth/signup').send({ email, password: 'correct horse', name: 'Again' }).expect(409);

    // Refresh rotates the token; the old one stops working
    const refreshed = await http
      .post('/api/auth/refresh')
      .set('Authorization', `Bearer ${signup.body.tokens.refreshToken}`)
      .expect(200);
    await http.post('/api/auth/refresh').set('Authorization', `Bearer ${signup.body.tokens.refreshToken}`).expect(401);
    token = refreshed.body.accessToken;

    // Photo
    const jpeg = await sharp({ create: { width: 2400, height: 1600, channels: 3, background: '#3366cc' } }).jpeg().toBuffer();
    const upload = await http.post('/api/images/upload').set(auth()).attach('file', jpeg, 'photo.jpg').expect(201);
    expect(upload.body.originalKey).toMatch(/^images\//);
    const preview = await fetchLocal(app, upload.body.previewUrl);
    expect(preview.status).toBe(200);

    // Frames
    const frames = await http.get('/api/templates').expect(200);
    const stickers = await http.get('/api/templates?category=sticker').expect(200);
    expect(frames.body.length).toBeGreaterThan(0);
    expect(stickers.body.every((s: { category: string }) => s.category === 'sticker')).toBe(true);

    // Design with live preview
    const editorState = {
      sourceImageKey: upload.body.originalKey,
      filters: { brightness: 5, contrast: 10, saturation: 0, warmth: 20, vignette: 30, blur: 0 },
      preset: 'warm',
      overlays: [{ templateId: frames.body[0].id, opacity: 1, x: 0.5, y: 0.5, scale: 1, rotation: 0 }],
      stickers: [{ id: 's1', templateId: stickers.body[0].id, x: 0.8, y: 0.2, scale: 0.2, rotation: 0 }],
      texts: [{ id: 't1', text: 'Léto 2026', x: 0.5, y: 0.9, fontSize: 6, fontFamily: 'sans', color: '#ffffff', rotation: 0, shadow: true }],
      aspectRatio: '4:6',
      rotation: 0,
    };
    const live = await http.post('/api/designs/preview').set(auth()).send({ editorState }).expect(200);
    expect(live.body.image).toMatch(/^data:image\/jpeg;base64,/);
    await http
      .post('/api/designs/preview')
      .set(auth())
      .send({ editorState: { ...editorState, sourceImageKey: 'images/someone-else/x.jpg' } })
      .expect(400);
    const design = await http.post('/api/designs').set(auth()).send({ editorState }).expect(201);
    expect(design.body.previewUrl).toBeTruthy();

    // Product, address, quote
    const products = await http.get('/api/products?type=print').expect(200);
    const variant = products.body[0].variants[0];
    const address = await http
      .post('/api/addresses')
      .set(auth())
      .send({ recipientName: 'Jana Tester', line1: '1 Main St', city: 'Austin', state: 'TX', zip: '78701', country: 'us', phone: '5125550100' })
      .expect(201);
    expect(address.body.isDefault).toBe(true);
    const quote = await http
      .post('/api/orders/quote')
      .set(auth())
      .send({ productVariantId: variant.id, quantity: 2, addressId: address.body.id })
      .expect(200);
    expect(quote.body.totalCents).toBe(quote.body.subtotalCents + quote.body.shippingCents + quote.body.taxCents);

    // Pay (mock). A retry reuses the same order.
    const checkout = { designId: design.body.id, productVariantId: variant.id, quantity: 2, addressId: address.body.id };
    const intent = await http.post('/api/payments/create-intent').set(auth()).send(checkout).expect(200);
    const again = await http.post('/api/payments/create-intent').set(auth()).send(checkout).expect(200);
    expect(again.body.orderId).toBe(intent.body.orderId);
    expect(intent.body).toMatchObject({ paymentMode: 'mock', clientSecret: null, amountCents: quote.body.totalCents });
    const paid = await http.post('/api/payments/mock-confirm').set(auth()).send({ orderId: intent.body.orderId }).expect(200);
    expect(paid.body.status).toBe('paid');

    // Worker: print files + submission (run in-process instead of through Redis)
    const deps: Deps = {
      prisma,
      storage: createStorage(process.env),
      provider: createPrintProvider(process.env),
      queue: { add: jest.fn() as never },
      log: () => undefined,
    };
    expect(await fulfilOrder(deps, intent.body.orderId)).toMatch(/^submitted as mock_/);
    expect(await fulfilOrder(deps, intent.body.orderId)).toBe('already submitted');
    const order = await prisma.order.findUniqueOrThrow({ where: { id: intent.body.orderId } });
    const files = JSON.parse(order.printFilesJson as string);
    const print = await sharp(await deps.storage.get(files.front)).metadata();
    expect([print.width, print.height].sort()).toEqual([1200, 1800]); // 4x6" at 300 dpi

    // Tracking from the provider
    await new Promise((r) => setTimeout(r, 1200));
    await syncOrder(deps, order.id);
    const shipped = await http.get(`/api/orders/${order.id}`).set(auth()).expect(200);
    expect(shipped.body.status).toBe('shipped');
    expect(shipped.body.trackingNumber).toMatch(/^MOCK/);
    expect(shipped.body.events.map((e: { type: string }) => e.type)).toEqual(
      expect.arrayContaining(['created', 'payment_succeeded', 'rendering', 'print_files_ready', 'submitted_to_provider', 'shipped']),
    );

    // Someone else cannot see it
    const other = await http
      .post('/api/auth/signup')
      .send({ email: `other-${email}`, password: 'correct horse', name: 'Other' })
      .expect(201);
    await http.get(`/api/orders/${order.id}`).set({ Authorization: `Bearer ${other.body.tokens.accessToken}` }).expect(404);
    await prisma.user.delete({ where: { id: other.body.user.id } });
  });
});

/** Opens a signed local file URL through the app (the URL points at PUBLIC_API_URL). */
async function fetchLocal(app: INestApplication, url: string) {
  const u = new URL(url);
  return request(app.getHttpServer()).get(`${u.pathname}${u.search}`);
}
