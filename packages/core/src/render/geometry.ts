import type { EditorCrop } from '@snapprint/shared';

export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Size {
  left: number;
  top: number;
}

export function parseAspect(aspect?: string | null): number | null {
  if (!aspect || aspect === 'original') return null;
  const m = /^(\d+(?:\.\d+)?)[:x](\d+(?:\.\d+)?)$/.exec(aspect);
  if (!m) return null;
  return Number(m[1]) / Number(m[2]);
}

/**
 * Orients an aspect ratio like the image: a portrait 4:6 print gets a
 * landscape 6:4 crop when the photo is landscape. The print file is rotated
 * back to the provider's orientation at the end.
 */
export function orientAspect(aspect: number, image: Size): number {
  const imageLandscape = image.width > image.height;
  const aspectLandscape = aspect > 1;
  if (aspect === 1 || imageLandscape === aspectLandscape) return aspect;
  return 1 / aspect;
}

/** Largest centred rectangle of the given aspect inside the area. */
export function centreCrop(area: Rect, aspect: number): Rect {
  let width = area.width;
  let height = Math.round(width / aspect);
  if (height > area.height) {
    height = area.height;
    width = Math.round(height * aspect);
  }
  return {
    left: area.left + Math.floor((area.width - width) / 2),
    top: area.top + Math.floor((area.height - height) / 2),
    width: Math.max(1, width),
    height: Math.max(1, height),
  };
}

/** Converts the normalised crop to pixels and applies the aspect constraint. */
export function computeCropRect(
  image: Size,
  crop: EditorCrop | undefined,
  aspect: number | null,
  keepOrientation = false,
): Rect {
  let rect: Rect = { left: 0, top: 0, width: image.width, height: image.height };
  if (crop) {
    rect = {
      left: clampInt(crop.x * image.width, 0, image.width - 1),
      top: clampInt(crop.y * image.height, 0, image.height - 1),
      width: 0,
      height: 0,
    };
    rect.width = clampInt(crop.width * image.width, 1, image.width - rect.left);
    rect.height = clampInt(crop.height * image.height, 1, image.height - rect.top);
  }
  if (aspect) rect = centreCrop(rect, keepOrientation ? aspect : orientAspect(aspect, rect));
  return rect;
}

/** Fits the target print size to the orientation of the cropped image. */
export function orientTarget(target: Size, image: Size): { size: Size; rotated: boolean } {
  const imageLandscape = image.width > image.height;
  const targetLandscape = target.width > target.height;
  if (target.width === target.height || imageLandscape === targetLandscape) return { size: target, rotated: false };
  return { size: { width: target.height, height: target.width }, rotated: true };
}

function clampInt(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(v)));
}
