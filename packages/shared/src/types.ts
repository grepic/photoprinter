// User types
export interface User {
  id: string;
  email: string;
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

export interface EditorOverlay {
  templateId: string;
  opacity: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface EditorSticker {
  id: string;
  assetKey: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface EditorText {
  id: string;
  text: string;
  x: number;
  y: number;
  fontSize: number;
  fontFamily: string;
  color: string;
  rotation: number;
  shadow: boolean;
}

export interface EditorCrop {
  x: number;
  y: number;
  width: number;
  height: number;
  aspectRatio?: string; // e.g., "4:6", "5:7", "1:1"
}

export interface EditorState {
  sourceImageKey: string;
  filters: EditorFilter;
  preset: EditorPreset['name'];
  overlays: EditorOverlay[];
  stickers: EditorSticker[];
  texts: EditorText[];
  crop?: EditorCrop;
  rotation: number; // 0, 90, 180, 270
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
  | 'general';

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

export interface ProductVariantMetadata {
  width?: number;
  height?: number;
  unit?: string;
  paperType?: string;
  finish?: string;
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
  | 'submitted_to_provider'
  | 'provider_processing'
  | 'in_production'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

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

export interface CalendarData {
  startMonth: number; // 1-12
  startYear: number;
  photos: string[]; // array of 12 image keys
  theme?: string;
  captions?: string[]; // optional captions for each month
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
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: User;
  tokens: AuthTokens;
}

export interface CreateDesignRequest {
  editorState: EditorState;
  sourceImageKey: string;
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
  clientSecret: string;
  orderId: string;
  amountCents: number;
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
  standard: number;
  express?: number;
  estimatedDays: number;
}

export interface ProviderOrderItem {
  variantId: string;
  quantity: number;
  imageUrl: string;
}

export interface ProviderOrderRequest {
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
  status: string;
  trackingNumber?: string;
  trackingUrl?: string;
  estimatedDelivery?: Date;
}
