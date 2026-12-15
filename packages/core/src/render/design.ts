import sharp, { OverlayOptions } from 'sharp';
import { FIXED_ORIENTATION_ASPECTS, frameStyleSvg, layoutCellRects, layoutCornerRadius, LAYOUTS, type EditorLayout, type EditorState, type EditorText } from '@snapprint/shared';
import { blurSigma, brightnessMultiplier, contrastLinear, saturationMultiplier, warmthMatrix } from './filters';
import { computeCropRect, orientAspect, orientTarget, parseAspect, Size } from './geometry';
import { escapeXml, FONT_STACKS } from './fonts';

export interface RenderOptions {
  /** Original (or preview) photo. */
  source: Buffer;
  editorState: EditorState;
  /** Photos of a collage layout by image key (the first photo may be left out: `source` is used). */
  layoutSources?: Map<string, Buffer>;
  /** Image buffers (PNG with alpha) of the templates used as overlays and stickers, by template id. */
  assets?: Map<string, Buffer>;
  /** Exact print size in pixels. The image is cropped to its aspect and scaled to it. */
  target?: Size;
  /** For previews: longest side in pixels (ignored when target is set). */
  maxSide?: number;
  /** Rotate the result back to the orientation of target if the photo was the other way. Default true. */
  matchTargetOrientation?: boolean;
  quality?: number;
}

export interface RenderResult {
  buffer: Buffer;
  width: number;
  height: number;
  /** Effective print resolution, when target was given (300 = print quality). */
  effectiveDpi?: number;
  warnings: string[];
}

const PRINT_DPI = 300;

/**
 * Renders a design exactly as described by the editor state. The same function
 * is used for live previews (small source) and print files (original source),
 * because every coordinate in the editor state is normalised.
 */
export async function renderDesign(opts: RenderOptions): Promise<RenderResult> {
  const { editorState: state } = opts;
  const warnings: string[] = [];

  // 1. Orientation: EXIF auto-rotate, then the user's rotation. A collage is
  //    built straight at the output shape instead.
  const rotated = state.layout
    ? await composeLayout(state, state.layout, opts, warnings)
    : await sharp(opts.source, { failOn: 'none' })
        .rotate()
        .rotate(state.rotation || 0)
        .toBuffer({ resolveWithObject: true });
  const imageSize = { width: rotated.info.width, height: rotated.info.height };

  // 2. Crop: the user's rectangle, constrained to the print's aspect ratio.
  const aspect = opts.target
    ? opts.target.width / opts.target.height
    : parseAspect(state.aspectRatio);
  const keepOrientation = !opts.target && FIXED_ORIENTATION_ASPECTS.includes(state.aspectRatio ?? '');
  const rect = computeCropRect(imageSize, state.layout ? undefined : state.crop, aspect, keepOrientation);
  let pipeline = sharp(rotated.data).extract(rect);

  // 3. Scale to the output size.
  let out: Size;
  let rotateBack = false;
  if (opts.target) {
    const oriented = orientTarget(opts.target, rect);
    out = oriented.size;
    rotateBack = oriented.rotated && opts.matchTargetOrientation !== false;
    const scale = out.width / rect.width;
    const dpi = Math.round(PRINT_DPI / scale);
    if (dpi < 150) warnings.push(`Low resolution: about ${dpi} dpi at this print size`);
    pipeline = pipeline.resize(out.width, out.height, { fit: 'fill', kernel: 'lanczos3' });
  } else {
    const maxSide = opts.maxSide || 1200;
    const scale = Math.min(1, maxSide / Math.max(rect.width, rect.height));
    out = { width: Math.max(1, Math.round(rect.width * scale)), height: Math.max(1, Math.round(rect.height * scale)) };
    pipeline = pipeline.resize(out.width, out.height, { fit: 'fill' });
  }
  let base = await pipeline.toBuffer();

  // 4. Colour filters (the editor stores preset values in filters already).
  const f = state.filters;
  let img = sharp(base);
  if (f.brightness || f.saturation) {
    img = img.modulate({ brightness: brightnessMultiplier(f.brightness), saturation: saturationMultiplier(f.saturation) });
  }
  if (f.contrast) {
    const { a, b } = contrastLinear(f.contrast);
    img = img.linear(a, b);
  }
  if (f.warmth) img = img.recomb(warmthMatrix(f.warmth));
  const sigma = blurSigma(f.blur, out.width, out.height);
  if (sigma >= 0.3) img = img.blur(sigma);
  base = await img.removeAlpha().toBuffer();

  // 5. Layers: vignette, overlays (frames), stickers, texts.
  const layers: OverlayOptions[] = [];
  if (f.vignette > 0) layers.push({ input: Buffer.from(vignetteSvg(out, f.vignette)), top: 0, left: 0 });

  for (const overlay of state.overlays || []) {
    const asset = opts.assets?.get(overlay.templateId);
    if (!asset) {
      warnings.push(`Overlay ${overlay.templateId} not found`);
      continue;
    }
    const w = Math.round(out.width * overlay.scale);
    const h = Math.round(out.height * overlay.scale);
    const layer = await placeAsset(asset, w, h, 'fill', overlay.rotation, overlay.opacity);
    const placed = await positioned(layer, overlay.x, overlay.y, out);
    if (placed) layers.push(placed);
  }

  if (state.frameStyle) {
    layers.push({ input: Buffer.from(frameStyleSvg(state.frameStyle, out.width, out.height)), top: 0, left: 0 });
  }

  for (const sticker of state.stickers || []) {
    const asset = opts.assets?.get(sticker.templateId);
    if (!asset) {
      warnings.push(`Sticker ${sticker.templateId} not found`);
      continue;
    }
    const w = Math.max(1, Math.round(out.width * sticker.scale));
    const layer = await placeAsset(asset, w, w, 'inside', sticker.rotation, 1);
    const placed = await positioned(layer, sticker.x, sticker.y, out);
    if (placed) layers.push(placed);
  }

  if (state.texts?.length) {
    layers.push({ input: Buffer.from(textSvg(out, state.texts)), top: 0, left: 0 });
  }

  let final = sharp(base);
  if (layers.length) final = sharp(await final.composite(layers).toBuffer());
  if (rotateBack) final = final.rotate(90);
  const buffer = await final
    .jpeg({ quality: opts.quality ?? (opts.target ? 95 : 82), chromaSubsampling: opts.target ? '4:4:4' : '4:2:0' })
    .withMetadata({ density: opts.target ? PRINT_DPI : 72 })
    .toBuffer();

  const finalSize = rotateBack ? { width: out.height, height: out.width } : out;
  return {
    buffer,
    ...finalSize,
    effectiveDpi: opts.target ? Math.round(PRINT_DPI / (out.width / rect.width)) : undefined,
    warnings,
  };
}

/**
 * Draws a collage: each photo fills its cell (cropped around its centre), on the
 * chosen background. The canvas already has the final shape, so the crop step
 * that follows keeps all of it.
 */
async function composeLayout(
  state: EditorState,
  layout: EditorLayout,
  opts: RenderOptions,
  warnings: string[],
): Promise<{ data: Buffer; info: { width: number; height: number } }> {
  const def = LAYOUTS[layout.id];
  const natural = { width: def.aspect, height: 1 };
  const wanted = opts.target ? opts.target.width / opts.target.height : parseAspect(state.aspectRatio) ?? def.aspect;
  const fixed = !opts.target && FIXED_ORIENTATION_ASPECTS.includes(state.aspectRatio ?? '');
  const aspect = def.aspect === 1 || fixed ? wanted : orientAspect(wanted, natural);
  const long = opts.target ? Math.max(opts.target.width, opts.target.height) : opts.maxSide || 1200;
  const width = aspect >= 1 ? long : Math.max(1, Math.round(long * aspect));
  const height = aspect >= 1 ? Math.max(1, Math.round(long / aspect)) : long;

  const rects = layoutCellRects(layout.id, width, height, layout.gap);
  const radius = layout.rounded ? layoutCornerRadius(width, height) : 0;
  const layers: OverlayOptions[] = [];
  for (const [i, rect] of rects.entries()) {
    const key = layout.photos[i];
    const source = key
      ? opts.layoutSources?.get(key) ?? (key === state.sourceImageKey ? opts.source : undefined)
      : undefined;
    let cell: Buffer;
    if (source) {
      if (opts.target) {
        const meta = await sharp(source, { failOn: 'none' }).rotate().metadata();
        const portrait = (meta.orientation ?? 1) >= 5;
        const sw = (portrait ? meta.height : meta.width) || rect.width;
        const sh = (portrait ? meta.width : meta.height) || rect.height;
        const dpi = Math.round(PRINT_DPI / Math.max(rect.width / sw, rect.height / sh));
        if (dpi < 150) warnings.push(`Low resolution: photo ${i + 1} is about ${dpi} dpi at this print size`);
      }
      cell = await sharp(source, { failOn: 'none' })
        .rotate()
        .resize(rect.width, rect.height, { fit: 'cover', position: 'centre' })
        .png()
        .toBuffer();
    } else {
      if (key) warnings.push(`Layout photo ${key} not found`);
      // An empty place: shown in previews so the user sees where a photo goes.
      cell = await sharp({ create: { width: rect.width, height: rect.height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0.12 } } })
        .png()
        .toBuffer();
    }
    if (radius) {
      const mask = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${rect.width}" height="${rect.height}"><rect width="${rect.width}" height="${rect.height}" rx="${radius}" ry="${radius}" fill="#fff"/></svg>`,
      );
      cell = await sharp(cell).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
    }
    layers.push({ input: cell, left: rect.left, top: rect.top });
  }
  const hex = layout.background.replace('#', '');
  const background = { r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16) };
  const data = await sharp({ create: { width, height, channels: 3, background } })
    .composite(layers)
    .png()
    .toBuffer();
  return { data, info: { width, height } };
}

async function placeAsset(
  asset: Buffer,
  width: number,
  height: number,
  fit: 'fill' | 'inside',
  rotation: number,
  opacity: number,
): Promise<{ buffer: Buffer; width: number; height: number }> {
  let img = sharp(asset).ensureAlpha().resize(width, height, { fit });
  if (opacity < 1) img = img.linear([1, 1, 1, Math.max(0, opacity)], [0, 0, 0, 0]);
  let buf = await img.png().toBuffer();
  if (rotation) {
    buf = await sharp(buf).rotate(rotation, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  }
  const meta = await sharp(buf).metadata();
  return { buffer: buf, width: meta.width || width, height: meta.height || height };
}

/** Places a layer centred at (x, y), cutting off whatever falls outside the image. */
async function positioned(
  layer: { buffer: Buffer; width: number; height: number },
  x: number,
  y: number,
  out: Size,
): Promise<OverlayOptions | null> {
  const left = Math.round(x * out.width - layer.width / 2);
  const top = Math.round(y * out.height - layer.height / 2);
  if (left >= 0 && top >= 0 && left + layer.width <= out.width && top + layer.height <= out.height) {
    return { input: layer.buffer, left, top };
  }
  // sharp refuses layers that overflow the image: cut the layer to its visible part.
  const visLeft = Math.max(0, left);
  const visTop = Math.max(0, top);
  const visRight = Math.min(out.width, left + layer.width);
  const visBottom = Math.min(out.height, top + layer.height);
  if (visRight <= visLeft || visBottom <= visTop) return null;
  const cut = await sharp(layer.buffer)
    .extract({ left: visLeft - left, top: visTop - top, width: visRight - visLeft, height: visBottom - visTop })
    .png()
    .toBuffer();
  return { input: cut, left: visLeft, top: visTop };
}

function vignetteSvg(size: Size, strength: number): string {
  const opacity = Math.min(0.85, (strength / 100) * 0.85);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}">
  <defs><radialGradient id="v" cx="50%" cy="50%" r="75%">
    <stop offset="45%" stop-color="#000" stop-opacity="0"/>
    <stop offset="100%" stop-color="#000" stop-opacity="${opacity.toFixed(3)}"/>
  </radialGradient></defs>
  <rect width="100%" height="100%" fill="url(#v)"/>
</svg>`;
}

export function textSvg(size: Size, texts: EditorText[]): string {
  const items = texts
    .map((t) => {
      const fontPx = Math.max(6, Math.round((t.fontSize / 100) * size.height));
      const x = Math.round(t.x * size.width);
      const y = Math.round(t.y * size.height);
      const shadow = t.shadow ? ' filter="url(#shadow)"' : '';
      const lines = t.text.split('\n');
      const tspans = lines
        .map((line, i) => {
          const dy = i === 0 ? -((lines.length - 1) / 2) * 1.15 : 1.15;
          return `<tspan x="${x}" dy="${dy.toFixed(2)}em">${escapeXml(line)}</tspan>`;
        })
        .join('');
      return `<text x="${x}" y="${y}" font-family="${FONT_STACKS[t.fontFamily] || FONT_STACKS.sans}" font-size="${fontPx}" font-weight="bold" fill="${t.color}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${t.rotation || 0} ${x} ${y})"${shadow}>${tspans}</text>`;
    })
    .join('\n');
  const blur = Math.max(1, Math.round(size.height / 400));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}">
  <defs><filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
    <feDropShadow dx="${blur}" dy="${blur}" stdDeviation="${blur}" flood-color="#000" flood-opacity="0.6"/>
  </filter></defs>
${items}
</svg>`;
}
