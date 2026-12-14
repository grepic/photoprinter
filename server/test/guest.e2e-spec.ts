/**
 * Photos and designs without an account: a guest session can upload and edit, but
 * addresses, quotes and payments need an account. Signing up or signing in keeps
 * everything the guest made. Needs a migrated, seeded database (see order-flow).
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import sharp from 'sharp';
import request from 'supertest';
import { AppModule } from '../src/app.module';

process.env.STRIPE_SECRET_KEY = '';
process.env.PRINT_PROVIDER = 'mock';
process.env.STORAGE_PROVIDER = 'local';

describe('guest sessions (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const prisma = new PrismaClient();
  const stamp = Date.now();
  const newEmail = `guest-signup-${stamp}@example.com`;
  const oldEmail = `guest-login-${stamp}@example.com`;
  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    app.setGlobalPrefix('api');
    await app.init();
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { in: [newEmail, oldEmail] } } });
    await prisma.$disconnect();
    await app.close();
  });

  /** Starts a guest session and saves one design; returns the guest's tokens and the design. */
  async function guestWithDesign() {
    const guest = await http.post('/api/auth/guest').expect(201);
    expect(guest.body.user).toMatchObject({ isGuest: true, email: null });
    const token = guest.body.tokens.accessToken;
    const jpeg = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: '#cc6633' } }).jpeg().toBuffer();
    const upload = await http.post('/api/images/upload').set(bearer(token)).attach('file', jpeg, 'photo.jpg').expect(201);
    const editorState = {
      sourceImageKey: upload.body.originalKey,
      filters: { brightness: 0, contrast: 0, saturation: 0, warmth: 0, vignette: 0, blur: 0 },
      preset: 'none',
      overlays: [],
      stickers: [],
      texts: [],
      aspectRatio: '4:6',
      rotation: 0,
    };
    const design = await http.post('/api/designs').set(bearer(token)).send({ editorState }).expect(201);
    return { tokens: guest.body.tokens, design: design.body, editorState };
  }

  it('lets a guest edit but not order, then keeps the design after sign-up', async () => {
    const { tokens, design, editorState } = await guestWithDesign();
    const res = await http.get('/api/addresses').set(bearer(tokens.accessToken)).expect(403);
    expect(res.body.code).toBe('ACCOUNT_REQUIRED');
    await http.post('/api/orders/quote').set(bearer(tokens.accessToken)).send({}).expect(403);
    await http.post('/api/payments/create-intent').set(bearer(tokens.accessToken)).send({}).expect(403);

    const signup = await http
      .post('/api/auth/signup')
      .send({ email: newEmail, password: 'correct horse', name: 'Nový zákazník', guestRefreshToken: tokens.refreshToken })
      .expect(201);
    expect(signup.body.user).toMatchObject({ email: newEmail, isGuest: false });
    const token = signup.body.tokens.accessToken;
    const designs = await http.get('/api/designs').set(bearer(token)).expect(200);
    expect(designs.body.map((d: { id: string }) => d.id)).toContain(design.id);
    // Same person, so the photo is still theirs to edit, and addresses now work.
    await http.post('/api/designs/preview').set(bearer(token)).send({ editorState }).expect(200);
    await http.get('/api/addresses').set(bearer(token)).expect(200);
  });

  it('moves a guest design into an existing account at sign-in', async () => {
    await http.post('/api/auth/signup').send({ email: oldEmail, password: 'correct horse', name: 'Stálý zákazník' }).expect(201);
    const { tokens, design, editorState } = await guestWithDesign();

    // A wrong password leaves the guest untouched.
    await http.post('/api/auth/login').send({ email: oldEmail, password: 'wrong one', guestRefreshToken: tokens.refreshToken }).expect(401);

    const login = await http
      .post('/api/auth/login')
      .send({ email: oldEmail, password: 'correct horse', guestRefreshToken: tokens.refreshToken })
      .expect(200);
    const token = login.body.tokens.accessToken;
    const designs = await http.get('/api/designs').set(bearer(token)).expect(200);
    expect(designs.body.map((d: { id: string }) => d.id)).toContain(design.id);
    // The photo was uploaded under the guest's id and still counts as the account's own.
    await http.post('/api/designs/preview').set(bearer(token)).send({ editorState }).expect(200);
    // The guest session is gone.
    await http.post('/api/auth/refresh').set(bearer(tokens.refreshToken)).expect(401);
  });

  it('ignores a token that is not a guest token', async () => {
    const login = await http.post('/api/auth/login').send({ email: oldEmail, password: 'correct horse' }).expect(200);
    const other = await http
      .post('/api/auth/signup')
      .send({ email: `x-${stamp}@example.com`, password: 'correct horse', name: 'X', guestRefreshToken: login.body.tokens.refreshToken })
      .expect(201);
    expect(other.body.user.id).not.toBe(login.body.user.id);
    await prisma.user.delete({ where: { id: other.body.user.id } });
  });
});
