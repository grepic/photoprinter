import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import type { CalendarData, CalendarTheme } from '@snapprint/shared';
import { escapeXml, FONT_STACKS } from './fonts';
import type { Size } from './geometry';

const THEMES: Record<CalendarTheme, { primary: string; text: string; muted: string; background: string; weekend: string }> = {
  modern: { primary: '#6366f1', text: '#111827', muted: '#9ca3af', background: '#ffffff', weekend: '#8b5cf6' },
  classic: { primary: '#1f2937', text: '#000000', muted: '#6b7280', background: '#fbfaf3', weekend: '#991b1b' },
  minimalist: { primary: '#000000', text: '#333333', muted: '#aaaaaa', background: '#ffffff', weekend: '#000000' },
  colorful: { primary: '#f43f5e', text: '#1a1a1a', muted: '#94a3b8', background: '#fffaf0', weekend: '#0ea5e9' },
};

const MONTHS = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  cs: ['Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen', 'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec'],
};

/** Weekday headers; English weeks start on Sunday, Czech weeks on Monday. */
const WEEKDAYS = {
  en: { names: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], firstDay: 0 },
  cs: { names: ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'], firstDay: 1 },
};

/** 11 x 8.5 inch landscape page at 300 dpi. */
export const DEFAULT_CALENDAR_PAGE: Size = { width: 3300, height: 2550 };

export interface CalendarMonth {
  year: number;
  month: number; // 1-12
}

/** The 12 months covered, starting at startMonth/startYear. */
export function calendarMonths(startMonth: number, startYear: number): CalendarMonth[] {
  return Array.from({ length: 12 }, (_, i) => {
    const m0 = startMonth - 1 + i;
    return { year: startYear + Math.floor(m0 / 12), month: (m0 % 12) + 1 };
  });
}

/** Weeks of a month as rows of 7 cells (null = empty cell). */
export function monthGrid(year: number, month: number, firstDayOfWeek: number): Array<Array<number | null>> {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const offset = (first - firstDayOfWeek + 7) % 7;
  const cells: Array<number | null> = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const rows: Array<Array<number | null>> = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

export interface CalendarRenderInput {
  data: CalendarData;
  /** Photo buffers in the order of data.photos. */
  photos: Buffer[];
  /** Page sizes: either one size for all 13 pages, or one per page (cover first). */
  pageSizes?: Size[];
  /** false when the print provider prints the dates itself and wants photos only. */
  includeGrid?: boolean;
}

export interface CalendarPage {
  name: string; // "cover", "2027-01", ...
  buffer: Buffer;
  width: number;
  height: number;
}

/** Renders the cover and 12 month pages as print-ready JPEGs (300 dpi). */
export async function renderCalendarPages(input: CalendarRenderInput): Promise<CalendarPage[]> {
  const { data, photos } = input;
  if (!photos.length) throw new Error('A calendar needs at least one photo');
  const locale = data.locale === 'cs' ? 'cs' : 'en';
  const theme = THEMES[(data.theme as CalendarTheme) || 'modern'] || THEMES.modern;
  const months = calendarMonths(data.startMonth, data.startYear);
  const sizeFor = (i: number): Size =>
    input.pageSizes?.length ? input.pageSizes[Math.min(i, input.pageSizes.length - 1)] : DEFAULT_CALENDAR_PAGE;
  const photoFor = (i: number) => photos[i % photos.length];

  const pages: CalendarPage[] = [];

  // Cover
  const coverSize = sizeFor(0);
  const lastMonth = months[11];
  const coverTitle =
    data.coverTitle ||
    (months[0].year === lastMonth.year ? String(months[0].year) : `${months[0].year} – ${lastMonth.year}`);
  pages.push({ name: 'cover', ...coverSize, buffer: await renderCover(photoFor(0), coverSize, coverTitle, theme) });

  for (let i = 0; i < 12; i++) {
    const size = sizeFor(i + 1);
    const { year, month } = months[i];
    const buffer =
      input.includeGrid === false
        ? await coverFit(photoFor(i), size)
        : await renderMonth({
            photo: photoFor(i),
            size,
            title: `${MONTHS[locale][month - 1]} ${year}`,
            caption: data.captions?.[i],
            grid: monthGrid(year, month, WEEKDAYS[locale].firstDay),
            weekdays: WEEKDAYS[locale].names,
            weekendColumns: WEEKDAYS[locale].firstDay === 1 ? [5, 6] : [0, 6],
            theme,
          });
    pages.push({ name: `${year}-${String(month).padStart(2, '0')}`, ...size, buffer });
  }
  return pages;
}

async function coverFit(photo: Buffer, size: Size): Promise<Buffer> {
  return sharp(photo, { failOn: 'none' })
    .rotate()
    .resize(size.width, size.height, { fit: 'cover', position: 'attention' })
    .jpeg({ quality: 93 })
    .withMetadata({ density: 300 })
    .toBuffer();
}

async function renderCover(photo: Buffer, size: Size, title: string, theme: (typeof THEMES)[CalendarTheme]) {
  const band = Math.round(size.height * 0.16);
  const fontPx = Math.round(band * 0.5);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}">
  <rect x="0" y="${size.height - band}" width="${size.width}" height="${band}" fill="${theme.background}" fill-opacity="0.92"/>
  <text x="${size.width / 2}" y="${size.height - band / 2}" font-family="${FONT_STACKS.sans}" font-size="${fontPx}" font-weight="bold" fill="${theme.primary}" text-anchor="middle" dominant-baseline="middle">${escapeXml(title)}</text>
</svg>`;
  const base = await sharp(photo, { failOn: 'none' })
    .rotate()
    .resize(size.width, size.height, { fit: 'cover', position: 'attention' })
    .toBuffer();
  return sharp(base)
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .jpeg({ quality: 93 })
    .withMetadata({ density: 300 })
    .toBuffer();
}

async function renderMonth(o: {
  photo: Buffer;
  size: Size;
  title: string;
  caption?: string;
  grid: Array<Array<number | null>>;
  weekdays: string[];
  weekendColumns: number[];
  theme: (typeof THEMES)[CalendarTheme];
}): Promise<Buffer> {
  const { size, theme } = o;
  const photoH = Math.round(size.height * 0.56);
  const margin = Math.round(size.width * 0.04);
  const titlePx = Math.round(size.height * 0.05);
  const captionPx = Math.round(size.height * 0.022);
  const gridTop = photoH + Math.round(titlePx * 1.9);
  const headerPx = Math.round(size.height * 0.022);
  const rowsTop = gridTop + Math.round(headerPx * 1.8);
  const rowH = Math.floor((size.height - rowsTop - margin * 0.5) / Math.max(5, o.grid.length));
  const colW = (size.width - margin * 2) / 7;
  const dayPx = Math.round(Math.min(rowH * 0.55, colW * 0.4));

  const parts: string[] = [];
  parts.push(
    `<text x="${margin}" y="${photoH + titlePx * 1.2}" font-family="${FONT_STACKS.sans}" font-size="${titlePx}" font-weight="bold" fill="${theme.primary}">${escapeXml(o.title)}</text>`,
  );
  if (o.caption) {
    parts.push(
      `<text x="${size.width - margin}" y="${photoH + titlePx * 1.2}" font-family="${FONT_STACKS.serif}" font-size="${captionPx}" font-style="italic" fill="${theme.muted}" text-anchor="end">${escapeXml(o.caption)}</text>`,
    );
  }
  o.weekdays.forEach((name, c) => {
    const x = margin + colW * c + colW / 2;
    const color = o.weekendColumns.includes(c) ? theme.weekend : theme.text;
    parts.push(
      `<text x="${x}" y="${gridTop + headerPx}" font-family="${FONT_STACKS.sans}" font-size="${headerPx}" font-weight="bold" fill="${color}" text-anchor="middle">${escapeXml(name)}</text>`,
    );
  });
  parts.push(
    `<line x1="${margin}" x2="${size.width - margin}" y1="${gridTop + headerPx * 1.4}" y2="${gridTop + headerPx * 1.4}" stroke="${theme.muted}" stroke-width="${Math.max(1, Math.round(size.height / 1000))}"/>`,
  );
  o.grid.forEach((row, r) => {
    row.forEach((day, c) => {
      if (!day) return;
      const x = margin + colW * c + colW / 2;
      const y = rowsTop + rowH * r + rowH * 0.6;
      const color = o.weekendColumns.includes(c) ? theme.weekend : theme.text;
      parts.push(
        `<text x="${x}" y="${y}" font-family="${FONT_STACKS.sans}" font-size="${dayPx}" fill="${color}" text-anchor="middle">${day}</text>`,
      );
    });
  });

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}">${parts.join('\n')}</svg>`;
  const photo = await sharp(o.photo, { failOn: 'none' })
    .rotate()
    .resize(size.width, photoH, { fit: 'cover', position: 'attention' })
    .toBuffer();
  return sharp({
    create: { width: size.width, height: size.height, channels: 3, background: theme.background },
  })
    .composite([
      { input: photo, top: 0, left: 0 },
      { input: Buffer.from(svg), top: 0, left: 0 },
    ])
    .jpeg({ quality: 93 })
    .withMetadata({ density: 300 })
    .toBuffer();
}

/** Small PDF (about 150 dpi) of all pages, for the customer and for checking. */
export async function buildCalendarPreviewPdf(pages: CalendarPage[]): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  for (const page of pages) {
    const small = await sharp(page.buffer)
      .resize(Math.round(page.width / 2))
      .jpeg({ quality: 80 })
      .toBuffer();
    const img = await pdf.embedJpg(small);
    // 300 dpi pixels -> 72 pt per inch
    const w = (page.width / 300) * 72;
    const h = (page.height / 300) * 72;
    const p = pdf.addPage([w, h]);
    p.drawImage(img, { x: 0, y: 0, width: w, height: h });
  }
  return Buffer.from(await pdf.save());
}
