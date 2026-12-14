export const EDITOR_PRESETS = {
  none: {
    name: 'none' as const,
    filters: {
      brightness: 0,
      contrast: 0,
      saturation: 0,
      warmth: 0,
      vignette: 0,
      blur: 0,
    },
  },
  vintage: {
    name: 'vintage' as const,
    filters: {
      brightness: -10,
      contrast: 15,
      saturation: -30,
      warmth: 20,
      vignette: 40,
      blur: 0,
    },
  },
  bw: {
    name: 'bw' as const,
    filters: {
      brightness: 0,
      contrast: 20,
      saturation: -100,
      warmth: 0,
      vignette: 0,
      blur: 0,
    },
  },
  cinematic: {
    name: 'cinematic' as const,
    filters: {
      brightness: -15,
      contrast: 25,
      saturation: -20,
      warmth: -10,
      vignette: 60,
      blur: 0,
    },
  },
  warm: {
    name: 'warm' as const,
    filters: {
      brightness: 5,
      contrast: 10,
      saturation: 15,
      warmth: 40,
      vignette: 0,
      blur: 0,
    },
  },
  cool: {
    name: 'cool' as const,
    filters: {
      brightness: 5,
      contrast: 10,
      saturation: 15,
      warmth: -40,
      vignette: 0,
      blur: 0,
    },
  },
};

/** width / height of the portrait orientation */
export const ASPECT_RATIOS = {
  '4:6': 4 / 6,
  '5:7': 5 / 7,
  '8:10': 8 / 10,
  '1:1': 1,
};

/** Print resolution used for print-ready files. */
export const PRINT_DPI = 300;

export const PRODUCT_SIZES = {
  print: ['4x6', '5x7', '8x10'],
  poster: ['12x18', '16x20', '24x36'],
  canvas: ['8x10', '12x16', '16x20', '24x36'],
  calendar: ['8.5x11', '11x17'],
};

export const TEMPLATE_CATEGORIES = [
  'christmas',
  'valentine',
  'travel',
  'baby',
  'birthday',
  'wedding',
  'graduation',
  'general',
] as const;

export const STICKER_CATEGORY = 'sticker';

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending_payment: 'Pending Payment',
  payment_processing: 'Processing Payment',
  payment_failed: 'Payment Failed',
  paid: 'Paid',
  rendering: 'Preparing Print Files',
  submitted_to_provider: 'Order Submitted',
  provider_processing: 'Processing',
  in_production: 'In Production',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
  fulfillment_failed: 'Needs Attention',
};

/** Statuses after which nothing changes any more. */
export const FINAL_ORDER_STATUSES = [
  'delivered',
  'cancelled',
  'refunded',
  'payment_failed',
] as const;

export const CURRENCY = 'usd';
export const DEFAULT_COUNTRY = 'US';

export const IMAGE_UPLOAD_LIMITS = {
  maxSizeMB: 25,
  allowedFormats: ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'],
  minWidth: 600,
  minHeight: 600,
  maxWidth: 10000,
  maxHeight: 10000,
};

export const CALENDAR_CONFIG = {
  monthCount: 12,
  minYear: 2024,
  maxYear: 2100,
  defaultTheme: 'modern',
  themes: ['modern', 'classic', 'minimalist', 'colorful'],
};
