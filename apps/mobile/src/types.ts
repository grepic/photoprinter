import type {
  EditorState,
  OrderStatus,
  ProductCatalogItem,
  ProductType,
  ProductVariant,
  ShippingSnapshot,
  TemplateWithUrls,
} from '@snapprint/shared';

/** Item of GET /designs. */
export interface DesignSummary {
  id: string;
  editorState: EditorState;
  previewUrl: string | null;
  createdAt: string;
}

/** Response of POST /designs (only the fields the app uses). */
export interface CreatedDesign {
  id: string;
}

/** Item of GET /templates. */
export type TemplateItem = Pick<
  TemplateWithUrls,
  'id' | 'name' | 'category' | 'overlayUrl' | 'thumbnailUrl'
>;

export type ProductVariantItem = Pick<
  ProductVariant,
  'id' | 'title' | 'size' | 'priceCents' | 'metadata'
>;

/** Item of GET /products. */
export interface ProductItem extends Pick<ProductCatalogItem, 'id' | 'title' | 'description' | 'type'> {
  variants: ProductVariantItem[];
}

export interface OrderEventItem {
  id: string;
  type: string;
  payload: Record<string, unknown> | null;
  createdAt: string;
}

export interface OrderProductVariant {
  size: string;
  title: string;
  catalogItem: { title: string; type: ProductType };
}

/** Response of GET /orders/:id. */
export interface OrderDetail {
  id: string;
  status: OrderStatus;
  quantity: number;
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  currency: string;
  trackingNumber: string | null;
  trackingUrl: string | null;
  trackingCarrier: string | null;
  shippingSnapshot: ShippingSnapshot;
  productVariant: OrderProductVariant;
  design: { previewUrl: string | null } | null;
  events: OrderEventItem[];
  createdAt: string;
}

/** Item of GET /orders. */
export type OrderSummary = Pick<
  OrderDetail,
  'id' | 'status' | 'quantity' | 'totalCents' | 'currency' | 'createdAt'
> & {
  productVariant?: OrderProductVariant;
  design?: { previewUrl?: string | null } | null;
};
