import { z } from 'zod';

// Auth schemas
export const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(100),
  name: z.string().min(1).max(100),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// Address schemas
export const addressSchema = z.object({
  recipientName: z.string().min(1).max(100),
  line1: z.string().min(1).max(200),
  line2: z.string().max(200).optional(),
  city: z.string().min(1).max(100),
  state: z.string().min(1).max(100),
  zip: z.string().min(1).max(20),
  country: z.string().length(2), // ISO country code
  phone: z.string().min(1).max(20),
  isDefault: z.boolean().default(false),
});

// Editor schemas
export const editorFilterSchema = z.object({
  brightness: z.number().min(-100).max(100).default(0),
  contrast: z.number().min(-100).max(100).default(0),
  saturation: z.number().min(-100).max(100).default(0),
  warmth: z.number().min(-100).max(100).default(0),
  vignette: z.number().min(0).max(100).default(0),
  blur: z.number().min(0).max(100).default(0),
});

export const editorOverlaySchema = z.object({
  templateId: z.string(),
  opacity: z.number().min(0).max(1),
  x: z.number(),
  y: z.number(),
  scale: z.number().min(0.1).max(5),
  rotation: z.number().min(0).max(360),
});

export const editorStickerSchema = z.object({
  id: z.string(),
  assetKey: z.string(),
  x: z.number(),
  y: z.number(),
  scale: z.number().min(0.1).max(5),
  rotation: z.number().min(0).max(360),
});

export const editorTextSchema = z.object({
  id: z.string(),
  text: z.string().max(500),
  x: z.number(),
  y: z.number(),
  fontSize: z.number().min(8).max(200),
  fontFamily: z.string(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  rotation: z.number().min(0).max(360),
  shadow: z.boolean(),
});

export const editorCropSchema = z.object({
  x: z.number().min(0),
  y: z.number().min(0),
  width: z.number().min(1),
  height: z.number().min(1),
  aspectRatio: z.string().optional(),
});

export const editorStateSchema = z.object({
  sourceImageKey: z.string(),
  filters: editorFilterSchema,
  preset: z.enum(['none', 'vintage', 'bw', 'cinematic', 'warm', 'cool']),
  overlays: z.array(editorOverlaySchema),
  stickers: z.array(editorStickerSchema),
  texts: z.array(editorTextSchema),
  crop: editorCropSchema.optional(),
  rotation: z.number().min(0).max(270).multipleOf(90),
});

export const createDesignSchema = z.object({
  editorState: editorStateSchema,
  sourceImageKey: z.string(),
});

// Order schemas
export const shippingEstimateSchema = z.object({
  addressId: z.string(),
  items: z.array(
    z.object({
      productVariantId: z.string(),
      quantity: z.number().min(1).max(100),
    })
  ),
});

export const calendarDataSchema = z.object({
  startMonth: z.number().min(1).max(12),
  startYear: z.number().min(2024).max(2100),
  photos: z.array(z.string()).length(12),
  theme: z.string().optional(),
  captions: z.array(z.string()).length(12).optional(),
});

export const createPaymentIntentSchema = z.object({
  designId: z.string(),
  productVariantId: z.string(),
  quantity: z.number().min(1).max(100),
  addressId: z.string(),
  calendarData: calendarDataSchema.optional(),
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
