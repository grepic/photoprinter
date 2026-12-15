import { EDITOR_LAYOUT_IDS, FRAME_STYLE_IDS, LAYOUT_MAX_GAP, LAYOUTS, type EditorLayoutId, type FrameStyleId } from './creative';
import { z } from 'zod';

// Auth schemas
export const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(100),
  name: z.string().min(1).max(100),
  /** Refresh token of the guest session on this device; its photos and designs move to the account. */
  guestRefreshToken: z.string().max(2000).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  guestRefreshToken: z.string().max(2000).optional(),
});

// Address schemas
export const addressSchema = z.object({
  recipientName: z.string().trim().min(1).max(100),
  line1: z.string().trim().min(1).max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(1).max(100),
  // Region / state code (e.g. "CA" in the US). Optional for countries without regions.
  state: z.string().trim().max(100).default(''),
  zip: z.string().trim().min(1).max(20),
  country: z
    .string()
    .trim()
    .length(2)
    .transform((c) => c.toUpperCase()), // ISO 3166-1 alpha-2
  phone: z.string().trim().min(3).max(30),
  isDefault: z.boolean().default(false),
});

export const updateAddressSchema = addressSchema.partial().strict();

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

// Editor schemas (coordinates are normalised 0..1, see types.ts)
export const editorFilterSchema = z.object({
  brightness: z.number().min(-100).max(100).default(0),
  contrast: z.number().min(-100).max(100).default(0),
  saturation: z.number().min(-100).max(100).default(0),
  warmth: z.number().min(-100).max(100).default(0),
  vignette: z.number().min(0).max(100).default(0),
  blur: z.number().min(0).max(100).default(0),
});

const unit = z.number().min(0).max(1);
const angle = z.number().min(-360).max(360);

export const editorOverlaySchema = z.object({
  templateId: z.string().min(1).max(100),
  opacity: unit.default(1),
  x: unit.default(0.5),
  y: unit.default(0.5),
  scale: z.number().min(0.1).max(5).default(1),
  rotation: angle.default(0),
});

export const editorStickerSchema = z.object({
  id: z.string().min(1).max(100),
  templateId: z.string().min(1).max(100),
  x: unit,
  y: unit,
  scale: z.number().min(0.02).max(1),
  rotation: angle.default(0),
});

export const editorTextSchema = z.object({
  id: z.string().min(1).max(100),
  text: z.string().min(1).max(200),
  x: unit,
  y: unit,
  fontSize: z.number().min(1).max(30),
  fontFamily: z.enum(['sans', 'serif', 'mono', 'script']).default('sans'),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  rotation: angle.default(0),
  shadow: z.boolean().default(false),
});

export const editorCropSchema = z
  .object({
    x: unit,
    y: unit,
    width: z.number().gt(0).max(1),
    height: z.number().gt(0).max(1),
  })
  .refine((c) => c.x + c.width <= 1.0001 && c.y + c.height <= 1.0001, {
    message: 'Crop rectangle must be inside the image',
  });

export const editorLayoutSchema = z
  .object({
    id: z.enum(EDITOR_LAYOUT_IDS as [EditorLayoutId, ...EditorLayoutId[]]),
    photos: z.array(z.string().min(1).max(300)).min(1).max(4),
    gap: z.number().min(0).max(LAYOUT_MAX_GAP).default(0.02),
    background: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#ffffff'),
    rounded: z.boolean().default(false),
  })
  .refine((layout) => layout.photos.length <= LAYOUTS[layout.id].cells.length, {
    message: 'More photos than the layout has places',
    path: ['photos'],
  });

export const editorStateSchema = z.object({
  sourceImageKey: z.string().min(1).max(300),
  filters: editorFilterSchema,
  preset: z.enum(['none', 'vintage', 'bw', 'cinematic', 'warm', 'cool']).default('none'),
  overlays: z.array(editorOverlaySchema).max(3).default([]),
  stickers: z.array(editorStickerSchema).max(30).default([]),
  texts: z.array(editorTextSchema).max(10).default([]),
  aspectRatio: z.enum(['original', '4:6', '5:7', '8:10', '1:1', '4:5', '9:16']).optional(),
  crop: editorCropSchema.optional(),
  rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).default(0),
  layout: editorLayoutSchema.optional(),
  frameStyle: z.enum(FRAME_STYLE_IDS as [FrameStyleId, ...FrameStyleId[]]).optional(),
}).superRefine((state, ctx) => {
  if (state.layout && state.layout.photos[0] !== state.sourceImageKey) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['layout', 'photos', 0], message: 'The first layout photo must be the source image' });
  }
});

export const createDesignSchema = z.object({
  editorState: editorStateSchema,
});

export const updateDesignSchema = z.object({
  editorState: editorStateSchema,
});

export const designPreviewSchema = z.object({
  editorState: editorStateSchema,
  productVariantId: z.string().max(100).optional(),
});

// Order schemas
export const shippingEstimateSchema = z.object({
  addressId: z.string().min(1),
  items: z
    .array(
      z.object({
        productVariantId: z.string().min(1),
        quantity: z.number().int().min(1).max(100),
      })
    )
    .min(1)
    .max(20),
});

export const quoteSchema = z.object({
  productVariantId: z.string().min(1),
  quantity: z.number().int().min(1).max(100),
  addressId: z.string().min(1),
});

export const calendarDataSchema = z.object({
  startMonth: z.number().int().min(1).max(12),
  startYear: z.number().int().min(2024).max(2100),
  photos: z.array(z.string().min(1).max(300)).min(1).max(12),
  theme: z.enum(['modern', 'classic', 'minimalist', 'colorful']).default('modern'),
  captions: z.array(z.string().max(80)).max(12).optional(),
  coverTitle: z.string().max(60).optional(),
  locale: z.enum(['en', 'cs']).default('en'),
});

export const createPaymentIntentSchema = z.object({
  designId: z.string().min(1),
  productVariantId: z.string().min(1),
  quantity: z.number().int().min(1).max(100),
  addressId: z.string().min(1),
  calendarData: calendarDataSchema.optional(),
});

export const mockConfirmSchema = z.object({
  orderId: z.string().min(1),
});

// Template schemas
export const createTemplateSchema = z.object({
  name: z.string().min(1).max(100),
  category: z.enum([
    'christmas',
    'valentine',
    'travel',
    'baby',
    'birthday',
    'wedding',
    'graduation',
    'general',
    'sticker',
  ]),
  overlayAssetKey: z.string(),
  thumbnailKey: z.string(),
});

// Product schemas
export const createProductSchema = z.object({
  provider: z.string(),
  providerProductId: z.string(),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  type: z.enum(['print', 'poster', 'canvas', 'calendar']),
  thumbnailKey: z.string().optional(),
});

export const createProductVariantSchema = z.object({
  catalogItemId: z.string(),
  providerVariantId: z.string(),
  title: z.string().min(1).max(200),
  size: z.string().min(1).max(50),
  priceCents: z.number().min(0),
  metadata: z.record(z.any()),
});
