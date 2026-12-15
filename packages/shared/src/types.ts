import type { EditorLayout, FrameStyleId } from './creative';
// User types
export interface User {
  id: string;
  /** Null while the person is a guest (no account yet). */
  email: string | null;
  /** True until the person signs up or signs in; guests can edit but not order. */
  isGuest?: boolean;
  name: string;
  avatarUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

// Address types
export interface Address {
  id: string;
  userId: string;
  recipientName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Design types
export interface EditorFilter {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  vignette: number;
  blur: number;
}

export interface EditorPreset {
  name: 'none' | 'vintage' | 'bw' | 'cinematic' | 'warm' | 'cool';
  filters: EditorFilter;
}

/**
 * Coordinates in the editor state are NORMALISED (0..1) relative to the final
 * (rotated + cropped) image, so the mobile preview and the server renderer use
 * the same coordinate system whatever the pixel size of the print file.
 */
export interface EditorOverlay {
  templateId: string;
  opacity: number; // 0..1
  x: number; // centre, 0..1
  y: number; // centre, 0..1
  scale: number; // 1 = covers the whole image
  rotation: number; // degrees, -180..180
}

export interface EditorSticker {
  id: string;
  templateId: string; // template with category "sticker"
  x: number; // centre, 0..1
  y: number; // centre, 0..1
  scale: number; // sticker width as a fraction of the image width (0.05..1)
  rotation: number; // degrees
}

export type EditorFontFamily = 'sans' | 'serif' | 'mono' | 'script';

export interface EditorText {
  id: string;
  text: string;
  x: number; // centre, 0..1
  y: number; // centre, 0..1
  fontSize: number; // percent of image height, 1..30
  fontFamily: EditorFontFamily;
  color: string; // #RRGGBB
  rotation: number; // degrees
  shadow: boolean;
}

export type EditorAspectRatio = 'original' | '4:6' | '5:7' | '8:10' | '1:1' | '4:5' | '9:16';

/** Crop rectangle, normalised 0..1 relative to the rotated source image. */
export interface EditorCrop {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EditorState {
  sourceImageKey: string;
  filters: EditorFilter;
  preset: EditorPreset['name'];
  overlays: EditorOverlay[];
  stickers: EditorSticker[];
  texts: EditorText[];
  aspectRatio?: EditorAspectRatio;
  crop?: EditorCrop;
  rotation: number; // 0, 90, 180, 270
  /** Collage of several photos; crop and rotation then do not apply. */
  layout?: EditorLayout;
  /** Playful frame drawn at the exact output size (story, film, neon...). */
  frameStyle?: FrameStyleId;
}

export interface Design {
  id: string;
  userId: string;
  editorState: EditorState;
  sourceImageKey: string;
  finalImageKey?: string;
  previewKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Template types
export type TemplateCategory =
  | 'christmas'
  | 'valentine'
  | 'travel'
  | 'baby'
  | 'birthday'
  | 'wedding'
  | 'graduation'
  | 'general'
  | 'sticker';

export interface Template {
  id: string;
  name: string;
  category: TemplateCategory;
  overlayAssetKey: string;
  thumbnailKey: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** Template as returned by GET /templates (with signed URLs). */
export interface TemplateWithUrls extends Template {
  overlayUrl: string;
  thumbnailUrl: string;
}

// Product types
export type ProductType = 'print' | 'poster' | 'canvas' | 'calendar';

export interface ProductCatalogItem {
  id: string;
  provider: string;
  providerProductId: string;
  title: string;
  description?: string;
  type: ProductType;
  thumbnailKey?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProviderPlaceholder {
  position: string; // e.g. "front", or calendar pages
  width: number; // pixels the provider expects
  height: number;
}

export interface ProductVariantMetadata {
  width?: number;
  height?: number;
  unit?: string;
  paperType?: string;
  finish?: string;
  /** Printify blueprint and print provider of this variant (required for real orders). */
  blueprintId?: number;
  printProviderId?: number;
  /** Print areas of the variant, from the Printify catalog. */
  placeholders?: ProviderPlaceholder[];
  /** Calendars: the provider prints the dates itself and wants photos only. */
  printsCalendarGrid?: boolean;
  [key: string]: any;
}

export interface ProductVariant {
  id: string;
  catalogItemId: string;
  providerVariantId: string;
  title: string;
  size: string;
  priceCents: number;
  metadata: ProductVariantMetadata;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Order types
export type OrderStatus =
  | 'pending_payment'
  | 'payment_processing'
  | 'payment_failed'
  | 'paid'
  | 'rendering'
  | 'submitted_to_provider'
  | 'provider_processing'
  | 'in_production'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded'
  | 'fulfillment_failed';

export interface ShippingSnapshot {
  recipientName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone: string;
}

export interface Order {
  id: string;
  userId: string;
  designId: string;
  productVariantId: string;
  quantity: number;
  status: OrderStatus;
  provider: string;
  providerOrderId?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  trackingCarrier?: string;
  shippingSnapshot: ShippingSnapshot;
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  currency: string;
  calendarData?: CalendarData;
  createdAt: Date;
  updatedAt: Date;
}

export type CalendarTheme = 'modern' | 'classic' | 'minimalist' | 'colorful';

export interface CalendarData {
  startMonth: number; // 1-12
  startYear: number;
  /** 1 to 12 uploaded image keys; fewer than 12 are repeated in order. */
  photos: string[];
  theme?: CalendarTheme;
  captions?: string[]; // optional caption for each month (up to 12)
  coverTitle?: string;
  locale?: 'en' | 'cs';
}

// Payment types
export type PaymentStatus =
  | 'pending'
  | 'processing'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'refunded';

export interface Payment {
  id: string;
  orderId: string;
  stripePaymentIntentId: string;
  status: PaymentStatus;
  amountCents: number;
  currency: string;
  createdAt: Date;
  updatedAt: Date;
}

// Order event types
export type OrderEventType =
  | 'created'
  | 'payment_initiated'
  | 'payment_succeeded'
  | 'payment_failed'
  | 'submitted_to_provider'
  | 'provider_accepted'
  | 'in_production'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded'
  | 'note_added';

export interface OrderEvent {
  id: string;
  orderId: string;
  type: OrderEventType;
  payload: Record<string, any>;
  createdAt: Date;
}

// API request/response types
export interface SignupRequest {
  email: string;
  password: string;
  name: string;
  /** Refresh token of the guest session on this device; its designs carry over. */
  guestRefreshToken?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  guestRefreshToken?: string;
}

export interface AuthResponse {
  user: User;
  tokens: AuthTokens;
}

export interface CreateDesignRequest {
  editorState: EditorState;
}

export interface UploadImageResponse {
  originalKey: string;
  previewKey: string;
  previewUrl: string;
  width: number;
  height: number;
}

export interface DesignPreviewRequest {
  editorState: EditorState;
  /** Optional product variant: crop the preview to that print's aspect ratio. */
  productVariantId?: string;
}

export interface DesignPreviewResponse {
  /** data:image/jpeg;base64,... */
  image: string;
  width: number;
  height: number;
}

export interface QuoteRequest {
  productVariantId: string;
  quantity: number;
  addressId: string;
}

export interface QuoteResponse {
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  currency: string;
  estimatedDays: number;
}

export type PaymentMode = 'stripe' | 'mock';

export interface PublicConfig {
  paymentMode: PaymentMode;
  stripePublishableKey: string | null;
  currency: string;
  printProvider: 'printify' | 'mock';
}

export interface ShippingEstimateRequest {
  addressId: string;
  items: Array<{
    productVariantId: string;
    quantity: number;
  }>;
}

export interface ShippingEstimateResponse {
  shippingCents: number;
  taxCents: number;
  estimatedDays: number;
}

export interface CreatePaymentIntentRequest {
  designId: string;
  productVariantId: string;
  quantity: number;
  addressId: string;
  calendarData?: CalendarData;
}

export interface CreatePaymentIntentResponse {
  /** null in mock payment mode (development without Stripe keys). */
  clientSecret: string | null;
  orderId: string;
  amountCents: number;
  currency: string;
  paymentMode: PaymentMode;
}

export interface OrderWithDetails extends Order {
  design: Design;
  productVariant: ProductVariant & {
    catalogItem: ProductCatalogItem;
  };
  events: OrderEvent[];
  payment?: Payment;
}

// Provider types
export interface ProviderProduct {
  id: string;
  title: string;
  description: string;
  variants: ProviderVariant[];
}

export interface ProviderVariant {
  id: string;
  title: string;
  priceCents: number;
  metadata: ProductVariantMetadata;
}

export interface ProviderShippingRate {
  standard: number; // cents
  express?: number; // cents
  estimatedDays: number;
}

export interface ProviderLineItemRef {
  variantId: string;
  blueprintId?: number;
  printProviderId?: number;
}

export interface ProviderOrderItem extends ProviderLineItemRef {
  quantity: number;
  /** position -> publicly reachable HTTPS image URL */
  printAreas: Record<string, string>;
}

export interface ProviderOrderRequest {
  /** Our internal order id: used as the provider's external_id (idempotency). */
  externalId: string;
  label?: string;
  email: string;
  items: ProviderOrderItem[];
  shipping: ShippingSnapshot;
}

export interface ProviderOrderResponse {
  providerOrderId: string;
  status: string;
  trackingNumber?: string;
  trackingUrl?: string;
}

export interface ProviderOrderStatus {
  /** Raw provider status. */
  status: string;
  /** Provider status mapped to our OrderStatus (undefined = no change). */
  mappedStatus?: OrderStatus;
  trackingNumber?: string;
  trackingUrl?: string;
  trackingCarrier?: string;
  deliveredAt?: string;
}
