// Social-style layouts (collages) and frame styles, shared by the server renderer,
// the app and the offline demo. Everything here is plain data and SVG strings, so
// the server (sharp), the browser (canvas) and the app draw exactly the same thing.

/** Social formats keep their shape (a story stays portrait even for a landscape photo). */
export const FIXED_ORIENTATION_ASPECTS: readonly string[] = ['4:5', '9:16'];

export type EditorLayoutId = 'duo-stack' | 'duo-side' | 'trio-hero' | 'trio-columns' | 'grid-4' | 'strip-4';

export const EDITOR_LAYOUT_IDS: readonly EditorLayoutId[] = [
  'duo-stack',
  'duo-side',
  'trio-hero',
  'trio-columns',
  'grid-4',
  'strip-4',
];

export interface LayoutCell {
  x: number; // 0..1
  y: number;
  width: number;
  height: number;
}

export interface LayoutDefinition {
  id: EditorLayoutId;
  name: string;
  /** Natural width / height of the collage, used when no print size or aspect is chosen. */
  aspect: number;
  cells: LayoutCell[];
}

const c = (x: number, y: number, width: number, height: number): LayoutCell => ({ x, y, width, height });

export const LAYOUTS: Record<EditorLayoutId, LayoutDefinition> = {
  'duo-stack': { id: 'duo-stack', name: 'Two, stacked', aspect: 4 / 5, cells: [c(0, 0, 1, 0.5), c(0, 0.5, 1, 0.5)] },
  'duo-side': { id: 'duo-side', name: 'Two, side by side', aspect: 4 / 5, cells: [c(0, 0, 0.5, 1), c(0.5, 0, 0.5, 1)] },
  'trio-hero': {
    id: 'trio-hero',
    name: 'One big, two small',
    aspect: 4 / 5,
    cells: [c(0, 0, 1, 0.6), c(0, 0.6, 0.5, 0.4), c(0.5, 0.6, 0.5, 0.4)],
  },
  'trio-columns': {
    id: 'trio-columns',
    name: 'Three columns',
    aspect: 4 / 5,
    cells: [c(0, 0, 1 / 3, 1), c(1 / 3, 0, 1 / 3, 1), c(2 / 3, 0, 1 / 3, 1)],
  },
  'grid-4': {
    id: 'grid-4',
    name: 'Grid of four',
    aspect: 1,
    cells: [c(0, 0, 0.5, 0.5), c(0.5, 0, 0.5, 0.5), c(0, 0.5, 0.5, 0.5), c(0.5, 0.5, 0.5, 0.5)],
  },
  'strip-4': {
    id: 'strip-4',
    name: 'Photo booth strip',
    aspect: 1 / 3,
    cells: [c(0, 0, 1, 0.25), c(0, 0.25, 1, 0.25), c(0, 0.5, 1, 0.25), c(0, 0.75, 1, 0.25)],
  },
};

export interface EditorLayout {
  id: EditorLayoutId;
  /** Image keys, one per cell in order. The first one is also the design's sourceImageKey. */
  photos: string[];
  /** Space between photos and around them, as a fraction of the shorter side (0..0.08). */
  gap: number;
  /** Colour behind the photos, #RRGGBB. */
  background: string;
  /** Rounded photo corners. */
  rounded: boolean;
}

export const LAYOUT_MAX_GAP = 0.08;

export interface PixelRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Pixel rectangles of a layout's cells on a canvas of the given size, with the gap applied. */
export function layoutCellRects(id: EditorLayoutId, width: number, height: number, gap: number): PixelRect[] {
  const g = Math.max(0, Math.min(LAYOUT_MAX_GAP, gap)) * Math.min(width, height);
  const innerW = width - g;
  const innerH = height - g;
  return LAYOUTS[id].cells.map((cell) => {
    const left = Math.round(g / 2 + cell.x * innerW + g / 2);
    const top = Math.round(g / 2 + cell.y * innerH + g / 2);
    const right = Math.round(g / 2 + (cell.x + cell.width) * innerW - g / 2);
    const bottom = Math.round(g / 2 + (cell.y + cell.height) * innerH - g / 2);
    return { left, top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) };
  });
}

/** Corner radius in pixels for rounded layout photos. */
export function layoutCornerRadius(width: number, height: number): number {
  return Math.round(Math.min(width, height) * 0.035);
}

// ---------------------------------------------------------------------------
// Frame styles: playful frames drawn at the exact output size, so circles stay
// round on a story (9:16) as well as on a square post.

export type FrameStyleId =
  | 'instant'
  | 'film'
  | 'camcorder'
  | 'story'
  | 'neon'
  | 'sparkle'
  | 'comic'
  | 'tape'
  | 'gold';

export const FRAME_STYLE_IDS: readonly FrameStyleId[] = [
  'instant',
  'film',
  'camcorder',
  'story',
  'neon',
  'sparkle',
  'comic',
  'tape',
  'gold',
];

export const FRAME_STYLES: Record<FrameStyleId, { name: string; description: string }> = {
  instant: { name: 'Instant', description: 'White instant-photo border with room to write below' },
  film: { name: 'Film', description: '35 mm film strip with sprocket holes' },
  camcorder: { name: 'Camcorder', description: 'REC dot, battery and viewfinder corners' },
  story: { name: 'Story', description: 'Progress bars and a profile ring, like a story' },
  neon: { name: 'Neon', description: 'Glowing pink to blue outline' },
  sparkle: { name: 'Sparkle', description: 'Y2K sparkles in the corners' },
  comic: { name: 'Comic', description: 'Bold outline, halftone dots and a WOW burst' },
  tape: { name: 'Scrapbook', description: 'Washi tape on the corners' },
  gold: { name: 'Gold', description: 'Fine double gold line' },
};

const f = (n: number) => n.toFixed(1);

function sparklePath(cx: number, cy: number, r: number): string {
  const k = r * 0.22;
  return `M${f(cx)} ${f(cy - r)} Q${f(cx + k)} ${f(cy - k)} ${f(cx + r)} ${f(cy)} Q${f(cx + k)} ${f(cy + k)} ${f(cx)} ${f(cy + r)} Q${f(cx - k)} ${f(cy + k)} ${f(cx - r)} ${f(cy)} Q${f(cx - k)} ${f(cy - k)} ${f(cx)} ${f(cy - r)} Z`;
}

function burst(cx: number, cy: number, r: number, points: number): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const rr = i % 2 === 0 ? r : r * 0.68;
    const a = (Math.PI / points) * i - Math.PI / 2;
    pts.push(`${f(cx + rr * Math.cos(a))},${f(cy + rr * Math.sin(a))}`);
  }
  return pts.join(' ');
}

/**
 * SVG of a frame style at an exact size (transparent where the photo shows).
 * Text uses generic font families so it renders without bundled fonts.
 */
export function frameStyleSvg(id: FrameStyleId, w: number, h: number): string {
  const s = Math.min(w, h);
  const open = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
  const close = '</svg>';
  switch (id) {
    case 'instant': {
      const side = s * 0.055;
      const bottom = s * 0.2;
      return `${open}<path fill-rule="evenodd" fill="#fbfaf7" d="M0 0H${w}V${h}H0Z M${f(side)} ${f(side)}V${f(h - bottom)}H${f(w - side)}V${f(side)}Z"/><rect x="${f(side)}" y="${f(side)}" width="${f(w - 2 * side)}" height="${f(h - side - bottom)}" fill="none" stroke="#000" stroke-opacity="0.08" stroke-width="${f(s * 0.004)}"/>${close}`;
    }
    case 'film': {
      const band = s * 0.1;
      const holeW = band * 0.42;
      const holeH = band * 0.3;
      const step = band * 0.62;
      const holes: string[] = [];
      for (let y = step / 2; y < h; y += step) {
        holes.push(`<rect x="${f((band - holeW) / 2)}" y="${f(y - holeH / 2)}" width="${f(holeW)}" height="${f(holeH)}" rx="${f(holeH * 0.2)}"/>`);
        holes.push(`<rect x="${f(w - band + (band - holeW) / 2)}" y="${f(y - holeH / 2)}" width="${f(holeW)}" height="${f(holeH)}" rx="${f(holeH * 0.2)}"/>`);
      }
      const fs = band * 0.22;
      return `${open}<rect width="${f(band)}" height="${h}" fill="#141414"/><rect x="${f(w - band)}" width="${f(band)}" height="${h}" fill="#141414"/><rect width="${w}" height="${f(s * 0.015)}" fill="#141414"/><rect y="${f(h - s * 0.015)}" width="${w}" height="${f(s * 0.015)}" fill="#141414"/><g fill="#efe9dc">${holes.join('')}</g><g fill="#f59e0b" font-family="monospace" font-weight="bold" font-size="${f(fs)}"><text transform="translate(${f(w - band * 0.12)} ${f(h * 0.28)}) rotate(90)">24  ▸ 24A</text><text transform="translate(${f(w - band * 0.12)} ${f(h * 0.78)}) rotate(90)">SNAP 400</text></g>${close}`;
    }
    case 'camcorder': {
      const m = s * 0.06;
      const len = s * 0.11;
      const sw = s * 0.007;
      const fs = s * 0.045;
      const corners = [
        `M${f(m)} ${f(m + len)}V${f(m)}H${f(m + len)}`,
        `M${f(w - m - len)} ${f(m)}H${f(w - m)}V${f(m + len)}`,
        `M${f(m)} ${f(h - m - len)}V${f(h - m)}H${f(m + len)}`,
        `M${f(w - m - len)} ${f(h - m)}H${f(w - m)}V${f(h - m - len)}`,
      ];
      const bx = w - m - s * 0.13;
      const by = m + s * 0.04;
      return `${open}<defs><filter id="sh" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="${f(s * 0.003)}" stdDeviation="${f(s * 0.004)}" flood-color="#000" flood-opacity="0.55"/></filter></defs><g filter="url(#sh)"><g fill="none" stroke="#fff" stroke-width="${f(sw)}" stroke-linecap="square">${corners.map((d) => `<path d="${d}"/>`).join('')}</g><circle cx="${f(m + s * 0.05)}" cy="${f(m + s * 0.065)}" r="${f(s * 0.02)}" fill="#ef4444"/><text x="${f(m + s * 0.085)}" y="${f(m + s * 0.08)}" fill="#fff" font-family="monospace" font-weight="bold" font-size="${f(fs)}">REC</text><rect x="${f(bx)}" y="${f(by)}" width="${f(s * 0.1)}" height="${f(s * 0.045)}" rx="${f(s * 0.006)}" fill="none" stroke="#fff" stroke-width="${f(sw * 0.7)}"/><rect x="${f(bx + s * 0.1)}" y="${f(by + s * 0.013)}" width="${f(s * 0.01)}" height="${f(s * 0.019)}" fill="#fff"/><rect x="${f(bx + s * 0.01)}" y="${f(by + s * 0.01)}" width="${f(s * 0.06)}" height="${f(s * 0.025)}" fill="#fff"/><text x="${f(m + s * 0.03)}" y="${f(h - m - s * 0.035)}" fill="#fff" font-family="monospace" font-weight="bold" font-size="${f(fs * 0.9)}">00:00:12:04</text><text x="${f(w - m - s * 0.03)}" y="${f(h - m - s * 0.035)}" fill="#fff" font-family="monospace" font-weight="bold" font-size="${f(fs * 0.9)}" text-anchor="end">SP ▶</text></g>${close}`;
    }
    case 'story': {
      const m = s * 0.035;
      const gap = s * 0.012;
      const barH = s * 0.008;
      const n = 4;
      const barW = (w - 2 * m - (n - 1) * gap) / n;
      const fill = [1, 1, 0.45, 0];
      const bars = Array.from({ length: n }, (_, i) => {
        const x = m + i * (barW + gap);
        return `<rect x="${f(x)}" y="${f(m)}" width="${f(barW)}" height="${f(barH)}" rx="${f(barH / 2)}" fill="#fff" fill-opacity="0.4"/>${fill[i] ? `<rect x="${f(x)}" y="${f(m)}" width="${f(barW * fill[i])}" height="${f(barH)}" rx="${f(barH / 2)}" fill="#fff"/>` : ''}`;
      }).join('');
      const r = s * 0.045;
      const cx = m + r + s * 0.008;
      const cy = m + barH + s * 0.035 + r;
      const pillH = s * 0.1;
      const pillY = h - m - pillH;
      return `${open}<defs><linearGradient id="ring" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#fbbf24"/><stop offset="0.5" stop-color="#f43f5e"/><stop offset="1" stop-color="#a855f7"/></linearGradient><linearGradient id="top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient><linearGradient id="bottom" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.4"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs><rect width="${w}" height="${f(s * 0.25)}" fill="url(#top)"/><rect y="${f(h - s * 0.25)}" width="${w}" height="${f(s * 0.25)}" fill="url(#bottom)"/>${bars}<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="#e5e7eb" stroke="url(#ring)" stroke-width="${f(s * 0.008)}"/><circle cx="${f(cx)}" cy="${f(cy - r * 0.2)}" r="${f(r * 0.32)}" fill="#9ca3af"/><path d="M${f(cx - r * 0.55)} ${f(cy + r * 0.6)}Q${f(cx)} ${f(cy + r * 0.05)} ${f(cx + r * 0.55)} ${f(cy + r * 0.6)}Z" fill="#9ca3af"/><text x="${f(cx + r + s * 0.025)}" y="${f(cy + s * 0.014)}" fill="#fff" font-family="sans-serif" font-weight="bold" font-size="${f(s * 0.04)}">my story</text><text x="${f(cx + r + s * 0.22)}" y="${f(cy + s * 0.014)}" fill="#fff" fill-opacity="0.75" font-family="sans-serif" font-size="${f(s * 0.034)}">2 h</text><rect x="${f(m)}" y="${f(pillY)}" width="${f(w - 2 * m - s * 0.14)}" height="${f(pillH)}" rx="${f(pillH / 2)}" fill="none" stroke="#fff" stroke-opacity="0.85" stroke-width="${f(s * 0.004)}"/><text x="${f(m + s * 0.045)}" y="${f(pillY + pillH / 2 + s * 0.013)}" fill="#fff" fill-opacity="0.9" font-family="sans-serif" font-size="${f(s * 0.036)}">Send a message</text><path transform="translate(${f(w - m - s * 0.09)} ${f(pillY + pillH * 0.18)}) scale(${f((s * 0.075) / 100)})" d="M50 88 C20 65 0 48 0 28 C0 12 12 0 27 0 C38 0 46 6 50 15 C54 6 62 0 73 0 C88 0 100 12 100 28 C100 48 80 65 50 88 Z" fill="none" stroke="#fff" stroke-width="9"/>${close}`;
    }
    case 'neon': {
      const m = s * 0.045;
      const rx = s * 0.05;
      const sw = s * 0.012;
      const rect = `x="${f(m)}" y="${f(m)}" width="${f(w - 2 * m)}" height="${f(h - 2 * m)}" rx="${f(rx)}"`;
      return `${open}<defs><linearGradient id="n" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff2bd6"/><stop offset="0.5" stop-color="#8b5cf6"/><stop offset="1" stop-color="#22d3ee"/></linearGradient><filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${f(s * 0.018)}"/></filter></defs><path fill-rule="evenodd" fill="#05010f" fill-opacity="0.55" d="M0 0H${w}V${h}H0Z M${f(m)} ${f(m)}V${f(h - m)}H${f(w - m)}V${f(m)}Z"/><rect ${rect} fill="none" stroke="url(#n)" stroke-width="${f(sw * 3)}" filter="url(#glow)" opacity="0.9"/><rect ${rect} fill="none" stroke="url(#n)" stroke-width="${f(sw)}"/><rect ${rect} fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="${f(sw * 0.3)}"/>${close}`;
    }
    case 'sparkle': {
      const m = s * 0.035;
      const spots: Array<[number, number, number, string]> = [
        [0.09, 0.08, 0.07, '#ffffff'],
        [0.19, 0.05, 0.03, '#fde68a'],
        [0.05, 0.18, 0.025, '#f9a8d4'],
        [0.91, 0.1, 0.05, '#fde68a'],
        [0.84, 0.05, 0.025, '#ffffff'],
        [0.92, 0.9, 0.075, '#ffffff'],
        [0.82, 0.95, 0.03, '#f9a8d4'],
        [0.95, 0.8, 0.025, '#fde68a'],
        [0.08, 0.92, 0.045, '#fde68a'],
        [0.16, 0.96, 0.022, '#ffffff'],
      ];
      const paths = spots
        .map(([x, y, r, color]) => `<path d="${sparklePath(x * w, y * h, r * s)}" fill="${color}"/>`)
        .join('');
      return `${open}<defs><filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${f(s * 0.008)}"/></filter></defs><rect x="${f(m)}" y="${f(m)}" width="${f(w - 2 * m)}" height="${f(h - 2 * m)}" rx="${f(s * 0.03)}" fill="none" stroke="#fff" stroke-opacity="0.9" stroke-width="${f(s * 0.006)}"/><g filter="url(#g)" opacity="0.8">${paths}</g>${paths}${close}`;
    }
    case 'comic': {
      const b = s * 0.028;
      const dots: string[] = [];
      const step = s * 0.035;
      for (let i = 0; i < 9; i++) {
        for (let j = 0; j < 9 - i; j++) {
          const r = step * 0.42 * (1 - (i + j) / 10);
          if (r <= 0) continue;
          dots.push(`<circle cx="${f(b + step * (i + 0.5))}" cy="${f(b + step * (j + 0.5))}" r="${f(r)}"/>`);
          dots.push(`<circle cx="${f(w - b - step * (i + 0.5))}" cy="${f(h - b - step * (j + 0.5))}" r="${f(r)}"/>`);
        }
      }
      const bx = w - s * 0.2;
      const by = s * 0.18;
      const br = s * 0.13;
      return `${open}<g fill="#ec4899" fill-opacity="0.85">${dots.join('')}</g><rect x="${f(b / 2)}" y="${f(b / 2)}" width="${f(w - b)}" height="${f(h - b)}" fill="none" stroke="#111" stroke-width="${f(b)}"/><polygon points="${burst(bx + s * 0.01, by + s * 0.012, br, 12)}" fill="#111"/><polygon points="${burst(bx, by, br, 12)}" fill="#facc15" stroke="#111" stroke-width="${f(s * 0.006)}"/><text x="${f(bx)}" y="${f(by + s * 0.022)}" fill="#111" font-family="sans-serif" font-weight="900" font-size="${f(s * 0.065)}" text-anchor="middle" transform="rotate(-10 ${f(bx)} ${f(by)})">WOW!</text>${close}`;
    }
    case 'tape': {
      const m = s * 0.03;
      const tw = s * 0.28;
      const th = s * 0.075;
      const tape = (cx: number, cy: number, angle: number, color: string, stripe: string) =>
        `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${angle})"><rect x="${f(-tw / 2)}" y="${f(-th / 2)}" width="${f(tw)}" height="${f(th)}" fill="${color}" fill-opacity="0.82"/><g stroke="${stripe}" stroke-opacity="0.55" stroke-width="${f(th * 0.12)}">${Array.from({ length: 7 }, (_, i) => `<line x1="${f(-tw / 2 + (i + 0.5) * (tw / 7))}" y1="${f(-th / 2)}" x2="${f(-tw / 2 + (i + 0.5) * (tw / 7) - th * 0.6)}" y2="${f(th / 2)}"/>`).join('')}</g></g>`;
      return `${open}<rect x="${f(m / 2)}" y="${f(m / 2)}" width="${f(w - m)}" height="${f(h - m)}" fill="none" stroke="#fffdf7" stroke-width="${f(m)}"/>${tape(s * 0.1, s * 0.07, -38, '#a7f3d0', '#ffffff')}${tape(w - s * 0.1, s * 0.07, 38, '#fbcfe8', '#ffffff')}${tape(s * 0.1, h - s * 0.07, 38, '#fde68a', '#ffffff')}${tape(w - s * 0.1, h - s * 0.07, -38, '#bfdbfe', '#ffffff')}${close}`;
    }
    case 'gold': {
      const outer = s * 0.035;
      const inner = s * 0.058;
      const d = s * 0.018;
      const diamond = (x: number, y: number) =>
        `<path d="M${f(x)} ${f(y - d)}L${f(x + d)} ${f(y)}L${f(x)} ${f(y + d)}L${f(x - d)} ${f(y)}Z" fill="url(#gold)"/>`;
      return `${open}<defs><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a87c1f"/><stop offset="0.35" stop-color="#f5d77a"/><stop offset="0.65" stop-color="#b8860b"/><stop offset="1" stop-color="#f3dc8c"/></linearGradient></defs><rect x="${f(outer)}" y="${f(outer)}" width="${f(w - 2 * outer)}" height="${f(h - 2 * outer)}" fill="none" stroke="url(#gold)" stroke-width="${f(s * 0.011)}"/><rect x="${f(inner)}" y="${f(inner)}" width="${f(w - 2 * inner)}" height="${f(h - 2 * inner)}" fill="none" stroke="url(#gold)" stroke-width="${f(s * 0.003)}"/>${diamond(w / 2, outer)}${diamond(w / 2, h - outer)}${diamond(outer, h / 2)}${diamond(w - outer, h / 2)}${close}`;
    }
  }
}
