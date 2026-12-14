import type { EditorFontFamily } from '@snapprint/shared';

/** Font stacks for SVG text (rendered by librsvg/pango through fontconfig). */
export const FONT_STACKS: Record<EditorFontFamily, string> = {
  sans: "'DejaVu Sans', 'Liberation Sans', Arial, sans-serif",
  serif: "'DejaVu Serif', 'Liberation Serif', Georgia, serif",
  mono: "'DejaVu Sans Mono', 'Liberation Mono', monospace",
  script: "'URW Chancery L', 'Z003', 'DejaVu Serif', cursive",
};

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
