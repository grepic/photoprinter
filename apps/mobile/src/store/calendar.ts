import type { CalendarData, CalendarTheme } from '@snapprint/shared';
import { create } from 'zustand';

export const CALENDAR_MAX_PHOTOS = 12;
export const CAPTION_MAX_LENGTH = 80;
export const COVER_TITLE_MAX_LENGTH = 60;

export type CalendarLocale = NonNullable<CalendarData['locale']>;

export interface CalendarPhoto {
  /** Uploaded original key. */
  key: string;
  localUri: string;
}

function nextMonth(): { month: number; year: number } {
  const now = new Date();
  const month = now.getMonth() + 2; // getMonth() is 0-based; +1 for 1-based, +1 for next month
  return month > 12 ? { month: 1, year: now.getFullYear() + 1 } : { month, year: now.getFullYear() };
}

interface CalendarStore {
  photos: CalendarPhoto[];
  startMonth: number;
  startYear: number;
  theme: CalendarTheme;
  locale: CalendarLocale;
  coverTitle: string;
  /** One caption per calendar month, index 0 = start month. */
  captions: string[];
  /** Cover design created from photos[0], with the key it was made from. */
  coverDesign: { id: string; photoKey: string } | null;

  addPhotos: (photos: CalendarPhoto[]) => void;
  removePhoto: (index: number) => void;
  setStart: (month: number, year: number) => void;
  setTheme: (theme: CalendarTheme) => void;
  setLocale: (locale: CalendarLocale) => void;
  setCoverTitle: (title: string) => void;
  setCaption: (index: number, caption: string) => void;
  setCoverDesign: (coverDesign: { id: string; photoKey: string }) => void;
  clear: () => void;
}

function initialState() {
  const start = nextMonth();
  return {
    photos: [] as CalendarPhoto[],
    startMonth: start.month,
    startYear: start.year,
    theme: 'modern' as CalendarTheme,
    locale: 'en' as CalendarLocale,
    coverTitle: '',
    captions: Array.from({ length: CALENDAR_MAX_PHOTOS }, () => ''),
    coverDesign: null,
  };
}

export const useCalendarStore = create<CalendarStore>()((set) => ({
  ...initialState(),

  addPhotos: (photos) =>
    set((state) => ({ photos: [...state.photos, ...photos].slice(0, CALENDAR_MAX_PHOTOS) })),
  removePhoto: (index) => set((state) => ({ photos: state.photos.filter((_, i) => i !== index) })),
  setStart: (startMonth, startYear) => set({ startMonth, startYear }),
  setTheme: (theme) => set({ theme }),
  setLocale: (locale) => set({ locale }),
  setCoverTitle: (coverTitle) => set({ coverTitle: coverTitle.slice(0, COVER_TITLE_MAX_LENGTH) }),
  setCaption: (index, caption) =>
    set((state) => ({
      captions: state.captions.map((c, i) => (i === index ? caption.slice(0, CAPTION_MAX_LENGTH) : c)),
    })),
  setCoverDesign: (coverDesign) => set({ coverDesign }),
  clear: () => set(initialState()),
}));

/** The calendarData payload for POST /payments/create-intent, or null without photos. */
export function buildCalendarData(state: CalendarStore): CalendarData | null {
  if (state.photos.length === 0) return null;
  const captions = state.captions.map((caption) => caption.trim());
  let lastCaption = captions.length - 1;
  while (lastCaption >= 0 && captions[lastCaption] === '') lastCaption -= 1;
  const coverTitle = state.coverTitle.trim();
  return {
    startMonth: state.startMonth,
    startYear: state.startYear,
    photos: state.photos.map((photo) => photo.key),
    theme: state.theme,
    locale: state.locale,
    ...(lastCaption >= 0 ? { captions: captions.slice(0, lastCaption + 1) } : {}),
    ...(coverTitle ? { coverTitle } : {}),
  };
}
