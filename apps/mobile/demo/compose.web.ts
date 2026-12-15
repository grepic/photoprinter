// Browser-only stand-in for the server preview, used by the offline demo build.
// The real app always shows the server's rendering (packages/core/src/render).
import { FIXED_ORIENTATION_ASPECTS, frameStyleSvg, layoutCellRects, layoutCornerRadius, LAYOUTS, type EditorState } from '@snapprint/shared';

const images = new Map<string, Promise<HTMLImageElement>>();
function load(src: string): Promise<HTMLImageElement> {
  if (!images.has(src)) {
    images.set(
      src,
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      }),
    );
  }
  return images.get(src)!;
}

const FONTS: Record<string, string> = {
  sans: 'Helvetica, Arial, sans-serif',
  serif: 'Georgia, serif',
  mono: 'Menlo, monospace',
  script: '"Brush Script MT", cursive',
};

function aspectOf(value: string | undefined): number | null {
  const m = value && /^(\d+):(\d+)$/.exec(value);
  return m ? Number(m[1]) / Number(m[2]) : null;
}

export async function composePreview(
  state: EditorState,
  sourceUri: string,
  assetUri: (templateId: string) => string | undefined,
  sourceOf: (imageKey: string) => string | undefined = () => undefined,
): Promise<{ image: string; width: number; height: number }> {
  const keepShape = FIXED_ORIENTATION_ASPECTS.includes(state.aspectRatio ?? '');
  let src: HTMLCanvasElement;
  let cx = 0, cy = 0, cw: number, ch: number;
  if (state.layout) {
    // Collage, as the server builds it: every photo fills its cell.
    const layout = state.layout;
    const def = LAYOUTS[layout.id];
    let aspect = aspectOf(state.aspectRatio) ?? def.aspect;
    if (!keepShape && def.aspect !== 1 && aspect !== 1 && (def.aspect > 1) !== (aspect > 1)) aspect = 1 / aspect;
    const LONG = 1200;
    cw = aspect >= 1 ? LONG : Math.round(LONG * aspect);
    ch = aspect >= 1 ? Math.round(LONG / aspect) : LONG;
    src = document.createElement('canvas');
    src.width = cw; src.height = ch;
    const s = src.getContext('2d')!;
    s.fillStyle = layout.background;
    s.fillRect(0, 0, cw, ch);
    const radius = layout.rounded ? layoutCornerRadius(cw, ch) : 0;
    const rects = layoutCellRects(layout.id, cw, ch, layout.gap);
    for (const [i, r] of rects.entries()) {
      const key = layout.photos[i];
      const uri = key ? sourceOf(key) ?? (key === state.sourceImageKey ? sourceUri : undefined) : undefined;
      s.save();
      s.beginPath();
      if (radius && typeof s.roundRect === 'function') s.roundRect(r.left, r.top, r.width, r.height, radius);
      else s.rect(r.left, r.top, r.width, r.height);
      s.clip();
      if (uri) {
        const img = await load(uri);
        const k = Math.max(r.width / img.naturalWidth, r.height / img.naturalHeight);
        const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
        s.drawImage(img, r.left + (r.width - dw) / 2, r.top + (r.height - dh) / 2, dw, dh);
      } else {
        s.fillStyle = 'rgba(0,0,0,0.12)';
        s.fillRect(r.left, r.top, r.width, r.height);
      }
      s.restore();
    }
  } else {
    const photo = await load(sourceUri);
    const rotated = state.rotation % 180 !== 0;
    const sw = rotated ? photo.naturalHeight : photo.naturalWidth;
    const sh = rotated ? photo.naturalWidth : photo.naturalHeight;
    cw = sw; ch = sh;
    // Crop area (normalised) and aspect, as the server does it.
    if (state.crop) {
      cx = state.crop.x * sw; cy = state.crop.y * sh; cw = state.crop.width * sw; ch = state.crop.height * sh;
    }
    let aspect = aspectOf(state.aspectRatio);
    if (!keepShape && aspect && aspect !== 1 && (cw > ch) !== (aspect > 1)) aspect = 1 / aspect;
    if (aspect) {
      if (cw / ch > aspect) { const w = ch * aspect; cx += (cw - w) / 2; cw = w; }
      else { const h = cw / aspect; cy += (ch - h) / 2; ch = h; }
    }
    // Rotate the source into an offscreen canvas first.
    src = document.createElement('canvas');
    src.width = sw; src.height = sh;
    const s = src.getContext('2d')!;
    s.translate(sw / 2, sh / 2);
    s.rotate((state.rotation * Math.PI) / 180);
    s.drawImage(photo, -photo.naturalWidth / 2, -photo.naturalHeight / 2);
  }
  const scale = Math.min(1, 1200 / Math.max(cw, ch));
  const W = Math.round(cw * scale), H = Math.round(ch * scale);

  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const f = state.filters;
  ctx.filter = [
    `brightness(${1 + (f.brightness / 100) * 0.6})`,
    `contrast(${1 + f.contrast / 100})`,
    `saturate(${Math.max(0, 1 + f.saturation / 100)})`,
    f.warmth > 0 ? `sepia(${(f.warmth / 100) * 0.35})` : '',
    f.warmth < 0 ? `hue-rotate(${(f.warmth / 100) * 15}deg)` : '',
    f.blur > 0 ? `blur(${(f.blur / 100) * 0.012 * Math.min(W, H)}px)` : '',
  ].join(' ');
  ctx.drawImage(src, cx, cy, cw, ch, 0, 0, W, H);
  ctx.filter = 'none';
  if (f.vignette > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${(f.vignette / 100) * 0.7})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  const place = (img: HTMLImageElement, x: number, y: number, w: number, h: number, deg: number, alpha = 1) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  };
  for (const o of state.overlays) {
    const uri = assetUri(o.templateId);
    if (!uri) continue;
    place(await load(uri), o.x * W, o.y * H, W * o.scale, H * o.scale, o.rotation, o.opacity);
  }
  if (state.frameStyle) {
    const svg = frameStyleSvg(state.frameStyle, W, H);
    ctx.drawImage(await load(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`), 0, 0, W, H);
  }
  for (const st of state.stickers) {
    const uri = assetUri(st.templateId);
    if (!uri) continue;
    const img = await load(uri);
    const w = W * st.scale;
    place(img, st.x * W, st.y * H, w, (w * img.naturalHeight) / img.naturalWidth, st.rotation);
  }
  for (const t of state.texts) {
    const size = (t.fontSize / 100) * H;
    ctx.save();
    ctx.translate(t.x * W, t.y * H);
    ctx.rotate((t.rotation * Math.PI) / 180);
    ctx.font = `bold ${size}px ${FONTS[t.fontFamily] ?? FONTS.sans}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (t.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = size * 0.15; ctx.shadowOffsetY = size * 0.05; }
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, 0, 0);
    ctx.restore();
  }
  return { image: canvas.toDataURL('image/jpeg', 0.88), width: W, height: H };
}
