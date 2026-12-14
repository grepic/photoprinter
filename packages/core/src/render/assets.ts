import sharp from 'sharp';

/**
 * Built-in overlay frames and stickers, drawn as SVG and turned into PNGs by
 * the seed script. They are simple placeholders until licensed artwork is
 * uploaded; the templates table only stores the storage key.
 */

export interface BuiltinAsset {
  id: string;
  name: string;
  category: string; // template category, "sticker" for stickers
  svg: string;
  width: number;
  height: number;
}

const W = 2400;
const H = 3000;

function heart(cx: number, cy: number, s: number, fill: string) {
  return `<path transform="translate(${cx - s / 2},${cy - s / 2}) scale(${s / 100})" d="M50 88 C20 65 0 48 0 28 C0 12 12 0 27 0 C38 0 46 6 50 15 C54 6 62 0 73 0 C88 0 100 12 100 28 C100 48 80 65 50 88 Z" fill="${fill}"/>`;
}

function star(cx: number, cy: number, r: number, fill: string) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.45;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
}

function snowflake(cx: number, cy: number, r: number, stroke: string) {
  const lines: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    lines.push(`<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`);
    const bx = cx + r * 0.6 * Math.cos(a);
    const by = cy + r * 0.6 * Math.sin(a);
    for (const d of [-0.5, 0.5]) {
      lines.push(
        `<line x1="${bx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${(bx + r * 0.3 * Math.cos(a + d)).toFixed(1)}" y2="${(by + r * 0.3 * Math.sin(a + d)).toFixed(1)}"/>`,
      );
    }
  }
  return `<g stroke="${stroke}" stroke-width="${Math.max(4, r / 8)}" stroke-linecap="round">${lines.join('')}</g>`;
}

function balloon(cx: number, cy: number, r: number, fill: string) {
  return `<g><line x1="${cx}" y1="${cy + r * 1.2}" x2="${cx}" y2="${cy + r * 3}" stroke="#555" stroke-width="${r / 12}"/><ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${r * 1.2}" fill="${fill}"/><ellipse cx="${cx - r * 0.35}" cy="${cy - r * 0.45}" rx="${r * 0.18}" ry="${r * 0.3}" fill="#fff" fill-opacity="0.5"/></g>`;
}

function along(count: number, fn: (x: number, y: number, i: number) => string) {
  const out: string[] = [];
  const step = (2 * (W + H)) / count;
  for (let i = 0; i < count; i++) {
    let d = i * step;
    let x: number, y: number;
    if (d < W) [x, y] = [d, 90];
    else if ((d -= W) < H) [x, y] = [W - 90, d];
    else if ((d -= H) < W) [x, y] = [W - d, H - 90];
    else [x, y] = [90, H - (d - W)];
    out.push(fn(x, y, i));
  }
  return out.join('');
}

function frame(inner: string, border: string, width = 120) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect x="${width / 2}" y="${width / 2}" width="${W - width}" height="${H - width}" fill="none" stroke="${border}" stroke-width="${width}"/>${inner}</svg>`;
}

export const BUILTIN_FRAMES: BuiltinAsset[] = [
  {
    id: 'christmas-frame',
    name: 'Christmas Frame',
    category: 'christmas',
    width: W,
    height: H,
    svg: frame(along(28, (x, y, i) => (i % 2 ? snowflake(x, y, 60, '#ffffff') : star(x, y, 60, '#facc15'))), '#b91c1c', 160),
  },
  {
    id: 'valentine-hearts',
    name: 'Valentine Hearts',
    category: 'valentine',
    width: W,
    height: H,
    svg: frame(along(30, (x, y, i) => heart(x, y, 120, i % 2 ? '#e11d48' : '#fb7185')), '#fecdd3', 100),
  },
  {
    id: 'travel-passport',
    name: 'Travel Stamp',
    category: 'travel',
    width: W,
    height: H,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect x="40" y="40" width="${W - 80}" height="${H - 80}" fill="none" stroke="#1e3a8a" stroke-width="30" stroke-dasharray="80 40"/><g transform="rotate(-12 ${W - 420} ${H - 380})"><circle cx="${W - 420}" cy="${H - 380}" r="260" fill="none" stroke="#1e3a8a" stroke-width="22" stroke-opacity="0.85"/><circle cx="${W - 420}" cy="${H - 380}" r="200" fill="none" stroke="#1e3a8a" stroke-width="8" stroke-opacity="0.85"/>${star(W - 420, H - 380, 90, '#1e3a8a')}</g></svg>`,
  },
  {
    id: 'baby-stars',
    name: 'Baby Stars',
    category: 'baby',
    width: W,
    height: H,
    svg: frame(along(26, (x, y, i) => star(x, y, 55, ['#93c5fd', '#f9a8d4', '#fde68a'][i % 3])), '#e0f2fe', 140),
  },
  {
    id: 'birthday-balloons',
    name: 'Birthday Balloons',
    category: 'birthday',
    width: W,
    height: H,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${balloon(260, 380, 170, '#ef4444')}${balloon(560, 300, 150, '#3b82f6')}${balloon(W - 300, 360, 170, '#22c55e')}${balloon(W - 600, 280, 140, '#eab308')}${along(40, (x, y, i) => `<rect x="${x}" y="${y}" width="40" height="18" fill="${['#f97316', '#a855f7', '#06b6d4', '#ec4899'][i % 4]}" transform="rotate(${i * 37} ${x} ${y})"/>`)}</svg>`,
  },
];

const S = 600;
export const BUILTIN_STICKERS: BuiltinAsset[] = [
  { id: 'sticker-heart', name: 'Heart', category: 'sticker', width: S, height: S, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${heart(S / 2, S / 2 + 20, 520, '#e11d48')}</svg>` },
  { id: 'sticker-star', name: 'Star', category: 'sticker', width: S, height: S, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${star(S / 2, S / 2, 290, '#facc15')}</svg>` },
  { id: 'sticker-snowflake', name: 'Snowflake', category: 'sticker', width: S, height: S, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${snowflake(S / 2, S / 2, 260, '#38bdf8')}</svg>` },
  { id: 'sticker-balloon', name: 'Balloon', category: 'sticker', width: S, height: S, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${balloon(S / 2, 200, 150, '#ef4444')}</svg>` },
  { id: 'sticker-sun', name: 'Sun', category: 'sticker', width: S, height: S, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><g stroke="#f59e0b" stroke-width="30" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => { const a = (Math.PI / 6) * i; return `<line x1="${S / 2 + 170 * Math.cos(a)}" y1="${S / 2 + 170 * Math.sin(a)}" x2="${S / 2 + 270 * Math.cos(a)}" y2="${S / 2 + 270 * Math.sin(a)}"/>`; }).join('')}</g><circle cx="${S / 2}" cy="${S / 2}" r="140" fill="#fbbf24"/></svg>` },
];

export async function rasteriseAsset(asset: BuiltinAsset): Promise<{ png: Buffer; thumbnail: Buffer }> {
  const png = await sharp(Buffer.from(asset.svg)).resize(asset.width, asset.height).png().toBuffer();
  const thumbnail = await sharp({
    create: { width: 240, height: asset.category === 'sticker' ? 240 : 300, channels: 4, background: { r: 229, g: 231, b: 235, alpha: 1 } },
  })
    .composite([{ input: await sharp(png).resize(240, asset.category === 'sticker' ? 240 : 300, { fit: 'inside' }).toBuffer(), gravity: 'center' }])
    .png()
    .toBuffer();
  return { png, thumbnail };
}
