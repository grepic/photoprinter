import { PRINT_DPI, type ProductVariantMetadata, type ProviderPlaceholder } from '@snapprint/shared';

/**
 * Print areas a variant needs files for. Printify variants carry their
 * placeholders (exact pixel sizes); other variants fall back to their size in
 * inches at 300 dpi.
 */
export function printTargetsOf(meta: ProductVariantMetadata): ProviderPlaceholder[] {
  const placeholders = (meta.placeholders ?? []).filter((p) => p.width > 0 && p.height > 0);
  if (placeholders.length) return placeholders;
  if (meta.width && meta.height) {
    const inches = (meta.unit ?? 'in') === 'cm' ? 1 / 2.54 : 1;
    return [
      {
        position: 'front',
        width: Math.round(meta.width * inches * PRINT_DPI),
        height: Math.round(meta.height * inches * PRINT_DPI),
      },
    ];
  }
  throw new Error('The product variant has no print size (placeholders or width/height)');
}

/** Scales a print area down for a screen preview, keeping its aspect ratio. */
export function previewTarget(target: ProviderPlaceholder, maxSide: number): { width: number; height: number } {
  const k = Math.min(1, maxSide / Math.max(target.width, target.height));
  return { width: Math.max(1, Math.round(target.width * k)), height: Math.max(1, Math.round(target.height * k)) };
}
