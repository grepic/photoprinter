/**
 * Collages and frame styles through the API: the preview draws a layout of the
 * user's own photos with a frame style, and a photo of someone else is refused.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import sharp from 'sharp';
import request from 'supertest';
import { AppModule } from '../src/app.module';

process.env.STRIPE_SECRET_KEY = '';
process.env.PRINT_PROVIDER = 'mock';
process.env.STORAGE_PROVIDER = 'local';

describe('layouts and frame styles (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
  const filters = { brightness: 0, contrast: 0, saturation: 0, warmth: 0, vignette: 0, blur: 0 };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    app.setGlobalPrefix('api');
    await app.init();
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    await app.close();
  });

  async function guestWithPhotos(count: number) {
    const guest = await http.post('/api/auth/guest').expect(201);
    const token = guest.body.tokens.accessToken as string;
    const keys: string[] = [];
    for (let i = 0; i < count; i++) {
      const jpeg = await sharp({ create: { width: 900, height: 700, channels: 3, background: i ? '#3366cc' : '#cc3333' } }).jpeg().toBuffer();
      const upload = await http.post('/api/images/upload').set(bearer(token)).attach('file', jpeg, `p${i}.jpg`).expect(201);
      keys.push(upload.body.originalKey);
    }
    return { token, keys };
  }

  const state = (keys: string[], over: Record<string, unknown> = {}) => ({
    sourceImageKey: keys[0],
    filters,
    preset: 'none',
    overlays: [],
    stickers: [],
    texts: [],
    rotation: 0,
    aspectRatio: '9:16',
    frameStyle: 'story',
    layout: { id: 'duo-stack', photos: keys, gap: 0.03, background: '#fdf2f8', rounded: true },
    ...over,
  });

  it('previews and saves a 9:16 collage with a story frame', async () => {
    const { token, keys } = await guestWithPhotos(2);
    const preview = await http.post('/api/designs/preview').set(bearer(token)).send({ editorState: state(keys) }).expect(200);
    expect(preview.body.width / preview.body.height).toBeCloseTo(9 / 16, 1);
    const saved = await http.post('/api/designs').set(bearer(token)).send({ editorState: state(keys) }).expect(201);
    expect(saved.body.editorState.layout.photos).toEqual(keys);
  });

  it("refuses another person's photo in a collage and a layout that does not start with the source photo", async () => {
    const mine = await guestWithPhotos(1);
    const theirs = await guestWithPhotos(1);
    await http
      .post('/api/designs/preview')
      .set(bearer(mine.token))
      .send({ editorState: state([mine.keys[0], theirs.keys[0]]) })
      .expect(400);
    await http
      .post('/api/designs/preview')
      .set(bearer(mine.token))
      .send({ editorState: { ...state(mine.keys), sourceImageKey: theirs.keys[0] } })
      .expect(400);
  });
});
