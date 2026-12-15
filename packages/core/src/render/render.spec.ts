import sharp from 'sharp';
import type { EditorState } from '@snapprint/shared';
import { renderDesign } from './design';
import { buildCalendarPreviewPdf, monthGrid, renderCalendarPages } from './calendar';
import { BUILTIN_FRAMES, BUILTIN_STICKERS, rasteriseAsset } from './assets';

const photo = (width = 1200, height = 800) =>
  sharp({ create: { width, height, channels: 3, background: { r: 30, g: 120, b: 200 } } })
    .jpeg()
    .toBuffer();

const baseState = (over: Partial<EditorState> = {}): EditorState => ({
  sourceImageKey: 'images/u/x.jpg',
  filters: { brightness: 0, contrast: 0, saturation: 0, warmth: 0, vignette: 0, blur: 0 },
  preset: 'none',
  overlays: [],
  stickers: [],
  texts: [],
  rotation: 0,
  ...over,
});

const solid = (r: number, g: number, b: number, width = 800, height = 800) =>
  sharp({ create: { width, height, channels: 3, background: { r, g, b } } }).jpeg().toBuffer();

async function pixel(buffer: Buffer, x: number, y: number) {
  const { data, info } = await sharp(buffer).raw().toBuffer({ resolveWithObject: true });
  const i = (Math.round(y) * info.width + Math.round(x)) * info.channels;
  return [data[i], data[i + 1], data[i + 2]];
}
const near = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]) < 25);

describe('layouts and frame styles', () => {
  const layout = (over = {}) => ({ id: 'grid-4' as const, photos: ['a', 'b', 'c', 'd'], gap: 0.05, background: '#ffffff', rounded: false, ...over });

  it('puts each photo in its cell of a 2 x 2 grid, with the background in the gaps', async () => {
    const sources = new Map([
      ['b', await solid(0, 255, 0)],
      ['c', await solid(0, 0, 255)],
      ['d', await solid(255, 255, 0)],
    ]);
    const res = await renderDesign({
      source: await solid(255, 0, 0),
      layoutSources: sources,
      editorState: baseState({ sourceImageKey: 'a', layout: layout() }),
      maxSide: 400,
    });
    expect([res.width, res.height]).toEqual([400, 400]);
    expect(near(await pixel(res.buffer, 100, 100), [255, 0, 0])).toBe(true);
    expect(near(await pixel(res.buffer, 300, 100), [0, 255, 0])).toBe(true);
    expect(near(await pixel(res.buffer, 100, 300), [0, 0, 255])).toBe(true);
    expect(near(await pixel(res.buffer, 300, 300), [255, 255, 0])).toBe(true);
    expect(near(await pixel(res.buffer, 200, 200), [255, 255, 255])).toBe(true);
    expect(near(await pixel(res.buffer, 3, 3), [255, 255, 255])).toBe(true);
    expect(res.warnings).toEqual([]);
  });

  it('builds a collage at the exact print size and marks empty places', async () => {
    const res = await renderDesign({
      source: await solid(255, 0, 0, 2000, 2000),
      editorState: baseState({ sourceImageKey: 'a', layout: layout({ id: 'trio-hero', photos: ['a'] }) }),
      target: { width: 2400, height: 3000 },
    });
    const meta = await sharp(res.buffer).metadata();
    expect([meta.width, meta.height]).toEqual([2400, 3000]);
    expect(near(await pixel(res.buffer, 1200, 800), [255, 0, 0])).toBe(true);
    expect(near(await pixel(res.buffer, 600, 2400), [255, 255, 255])).toBe(false); // empty place is greyed
  });

  it('warns when one collage photo is too small for the print', async () => {
    const res = await renderDesign({
      source: await solid(255, 0, 0, 2000, 2000),
      layoutSources: new Map([['b', await solid(0, 0, 255, 200, 200)]]),
      editorState: baseState({ sourceImageKey: 'a', layout: layout({ id: 'duo-side', photos: ['a', 'b'] }) }),
      target: { width: 2400, height: 3000 },
    });
    expect(res.warnings.join()).toMatch(/photo 2 is about/);
  });

  it('renders a 9:16 story with every frame style', async () => {
    for (const frameStyle of ['instant', 'film', 'camcorder', 'story', 'neon', 'sparkle', 'comic', 'tape', 'gold'] as const) {
      const res = await renderDesign({
        source: await photo(1600, 1200),
        editorState: baseState({ aspectRatio: '9:16', frameStyle }),
        maxSide: 640,
      });
      expect(Math.abs(res.width / res.height - 9 / 16)).toBeLessThan(0.02);
      expect(res.warnings).toEqual([]);
    }
  });

  it('draws the instant frame as a white border with a wide bottom', async () => {
    const res = await renderDesign({ source: await solid(0, 0, 0), editorState: baseState({ frameStyle: 'instant' }), maxSide: 500 });
    expect(near(await pixel(res.buffer, 250, 480), [251, 250, 247])).toBe(true);
    expect(near(await pixel(res.buffer, 250, 200), [0, 0, 0])).toBe(true);
  });
});

describe('renderDesign', () => {
  it('renders a print file at the exact target size and 300 dpi', async () => {
    const res = await renderDesign({ source: await photo(), editorState: baseState(), target: { width: 1800, height: 1200 } });
    const meta = await sharp(res.buffer).metadata();
    expect([meta.width, meta.height]).toEqual([1800, 1200]);
    expect(meta.density).toBe(300);
    expect(res.warnings).toEqual([]); // 1200 px over 6 inches = 200 dpi, fine
  });

  it('warns when the photo is too small for the print', async () => {
    const res = await renderDesign({ source: await photo(600, 400), editorState: baseState(), target: { width: 1800, height: 1200 } });
    expect(res.warnings.join()).toMatch(/Low resolution: about 100 dpi/);
  });

  it('keeps a landscape photo landscape on a portrait print by rotating the file', async () => {
    const res = await renderDesign({ source: await photo(), editorState: baseState(), target: { width: 1200, height: 1800 } });
    const meta = await sharp(res.buffer).metadata();
    expect([meta.width, meta.height]).toEqual([1200, 1800]);
  });

  it('applies filters, frames, stickers, text and aspect crops', async () => {
    const frame = await rasteriseAsset(BUILTIN_FRAMES[0]);
    const sticker = await rasteriseAsset(BUILTIN_STICKERS[0]);
    const assets = new Map([
      [BUILTIN_FRAMES[0].id, frame.png],
      [BUILTIN_STICKERS[0].id, sticker.png],
    ]);
    const state = baseState({
      filters: { brightness: 10, contrast: 20, saturation: -100, warmth: 30, vignette: 50, blur: 5 },
      overlays: [{ templateId: BUILTIN_FRAMES[0].id, opacity: 0.8, x: 0.5, y: 0.5, scale: 1, rotation: 0 }],
      stickers: [{ id: 's1', templateId: BUILTIN_STICKERS[0].id, x: 0.95, y: 0.05, scale: 0.3, rotation: 15 }],
      texts: [
        { id: 't1', text: 'Ahoj & <svět>\nřádek 2', x: 0.5, y: 0.9, fontSize: 8, fontFamily: 'serif', color: '#FFFFFF', rotation: 0, shadow: true },
      ],
      aspectRatio: '1:1',
      rotation: 90,
    });
    const res = await renderDesign({ source: await photo(), editorState: state, assets, maxSide: 600 });
    const meta = await sharp(res.buffer).metadata();
    expect(meta.width).toBe(meta.height);
    expect(meta.width).toBeLessThanOrEqual(600);
  });
});

describe('calendar', () => {
  it('builds Monday-first grids for Czech and Sunday-first for English', () => {
    // 1 December 2026 is a Tuesday.
    expect(monthGrid(2026, 12, 1)[0]).toEqual([null, 1, 2, 3, 4, 5, 6]);
    expect(monthGrid(2026, 12, 0)[0]).toEqual([null, null, 1, 2, 3, 4, 5]);
  });

  it('renders a cover and 12 months plus a PDF proof', async () => {
    const pages = await renderCalendarPages({
      data: { startMonth: 11, startYear: 2026, photos: ['a'], theme: 'classic', locale: 'cs', coverTitle: 'Rodina 2027' },
      photos: [await photo()],
      pageSizes: [{ width: 1100, height: 850 }],
    });
    expect(pages).toHaveLength(13);
    expect(pages[0].name).toBe('cover');
    expect(pages[1].name).toBe('2026-11');
    expect(pages[12].name).toBe('2027-10');
    const pdf = await buildCalendarPreviewPdf(pages);
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
  }, 60_000);
});
