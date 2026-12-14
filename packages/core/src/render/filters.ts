import type { EditorFilter } from '@snapprint/shared';

/** Pure maths shared by the renderer and its tests. */
export function contrastLinear(contrast: number): { a: number; b: number } {
  const a = 1 + contrast / 100; // -100 -> 0 (flat grey), +100 -> 2
  return { a, b: 128 * (1 - a) };
}

export function brightnessMultiplier(brightness: number): number {
  return 1 + (brightness / 100) * 0.6;
}

export function saturationMultiplier(saturation: number): number {
  return Math.max(0, 1 + saturation / 100);
}

/** Warm = more red, less blue; cool = the opposite. */
export function warmthMatrix(warmth: number): [[number, number, number], [number, number, number], [number, number, number]] {
  const k = (warmth / 100) * 0.18;
  return [
    [1 + k, 0, 0],
    [0, 1 + k * 0.2, 0],
    [0, 0, 1 - k],
  ];
}

/** Blur radius scales with the image size, so preview and print look the same. */
export function blurSigma(blur: number, width: number, height: number): number {
  if (blur <= 0) return 0;
  return (blur / 100) * 0.012 * Math.min(width, height);
}

export function isNeutral(f: EditorFilter): boolean {
  return !f.brightness && !f.contrast && !f.saturation && !f.warmth && !f.vignette && !f.blur;
}
