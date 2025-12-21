import {
  ProviderProduct,
  ProviderShippingRate,
  ProviderOrderRequest,
  ProviderOrderResponse,
  ProviderOrderStatus,
  ShippingSnapshot,
} from './types';

/**
 * Print provider interface
 * Implementations: Printify, Printful, Gelato
 */
export interface IPrintProvider {
  /**
   * Get available products from provider
   */
  listCatalog(): Promise<ProviderProduct[]>;

  /**
   * Get shipping rates for an address and items
   */
  getShippingRates(
    address: ShippingSnapshot,
    items: Array<{ variantId: string; quantity: number }>
  ): Promise<ProviderShippingRate>;

  /**
   * Create order with provider
   */
  createOrder(order: ProviderOrderRequest): Promise<ProviderOrderResponse>;

  /**
   * Get order status from provider
   */
  getOrderStatus(providerOrderId: string): Promise<ProviderOrderStatus>;

  /**
   * Cancel order (if supported)
   */
  cancelOrder?(providerOrderId: string): Promise<boolean>;
}

/**
 * Storage provider interface
 * Implementations: S3, MinIO
 */
export interface IStorageProvider {
  /**
   * Upload file to storage
   */
  upload(
    key: string,
    buffer: Buffer,
    contentType: string,
    metadata?: Record<string, string>
  ): Promise<string>;

  /**
   * Get signed URL for uploading from client
   */
  getUploadUrl(key: string, contentType: string): Promise<{ url: string; key: string }>;

  /**
   * Get signed URL for downloading
   */
  getDownloadUrl(key: string, expiresIn?: number): Promise<string>;

  /**
   * Get public URL (for public buckets)
   */
  getPublicUrl(key: string): string;

  /**
   * Delete file
   */
  delete(key: string): Promise<void>;

  /**
   * Check if file exists
   */
  exists(key: string): Promise<boolean>;
}

/**
 * Email provider interface
 * Implementations: SendGrid, SES, Mailgun
 */
export interface IEmailProvider {
  /**
   * Send email
   */
  send(options: {
    to: string;
    subject: string;
    html: string;
    text?: string;
  }): Promise<void>;

  /**
   * Send order confirmation email
   */
  sendOrderConfirmation(to: string, orderData: any): Promise<void>;

  /**
   * Send shipping notification email
   */
  sendShippingNotification(to: string, trackingData: any): Promise<void>;
}
