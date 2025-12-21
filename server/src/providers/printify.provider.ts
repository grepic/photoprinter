import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import {
  IPrintProvider,
  ProviderProduct,
  ProviderShippingRate,
  ProviderOrderRequest,
  ProviderOrderResponse,
  ProviderOrderStatus,
  ShippingSnapshot,
} from '@snapprint/shared';

@Injectable()
export class PrintifyProvider implements IPrintProvider {
  private client: AxiosInstance;
  private shopId: string;

  constructor(private configService: ConfigService) {
    const apiToken = this.configService.get('PRINTIFY_API_TOKEN');
    this.shopId = this.configService.get('PRINTIFY_SHOP_ID');

    this.client = axios.create({
      baseURL: 'https://api.printify.com/v1',
      headers: {
        'Authorization': `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
    });
  }

  async listCatalog(): Promise<ProviderProduct[]> {
    try {
      const response = await this.client.get(`/shops/${this.shopId}/products.json`);
      const products = response.data;

      return products.map((product: any) => ({
        id: product.id,
        title: product.title,
        description: product.description,
        variants: product.variants.map((variant: any) => ({
          id: variant.id,
          title: variant.title,
          priceCents: variant.price,
          metadata: {
            sku: variant.sku,
            grams: variant.grams,
            is_enabled: variant.is_enabled,
          },
        })),
      }));
    } catch (error) {
      console.error('Printify catalog error:', error.response?.data || error.message);
      throw error;
    }
  }

  async getShippingRates(
    address: ShippingSnapshot,
    items: Array<{ variantId: string; quantity: number }>
  ): Promise<ProviderShippingRate> {
    try {
      const response = await this.client.post(
        `/shops/${this.shopId}/orders/shipping.json`,
        {
          line_items: items.map(item => ({
            variant_id: parseInt(item.variantId),
            quantity: item.quantity,
          })),
          address_to: {
            first_name: address.recipientName.split(' ')[0],
            last_name: address.recipientName.split(' ').slice(1).join(' ') || 'Unknown',
            address1: address.line1,
            address2: address.line2 || '',
            city: address.city,
            region: address.state,
            zip: address.zip,
            country: address.country,
          },
        }
      );

      const shipping = response.data;

      return {
        standard: Math.round((shipping.standard?.cost || 0) * 100),
        express: shipping.express?.cost ? Math.round(shipping.express.cost * 100) : undefined,
        estimatedDays: shipping.standard?.max_delivery_days || 7,
      };
    } catch (error) {
      console.error('Printify shipping error:', error.response?.data || error.message);
      // Return default shipping cost if API fails
      return {
        standard: 595, // $5.95
        estimatedDays: 7,
      };
    }
  }

  async createOrder(orderRequest: ProviderOrderRequest): Promise<ProviderOrderResponse> {
    try {
      const response = await this.client.post(`/shops/${this.shopId}/orders.json`, {
        external_id: `order_${Date.now()}`,
        line_items: orderRequest.items.map(item => ({
          print_provider_id: 99, // Generic print provider ID
          variant_id: parseInt(item.variantId),
          quantity: item.quantity,
          print_areas: {
            front: item.imageUrl,
          },
        })),
        shipping_method: 1, // Standard shipping
        send_shipping_notification: true,
        address_to: {
          first_name: orderRequest.shipping.recipientName.split(' ')[0],
          last_name: orderRequest.shipping.recipientName.split(' ').slice(1).join(' ') || 'Unknown',
          email: 'customer@snapprint.com', // You may want to pass this from order
          phone: orderRequest.shipping.phone,
          country: orderRequest.shipping.country,
          region: orderRequest.shipping.state,
          address1: orderRequest.shipping.line1,
          address2: orderRequest.shipping.line2 || '',
          city: orderRequest.shipping.city,
          zip: orderRequest.shipping.zip,
        },
      });

      const order = response.data;

      return {
        providerOrderId: order.id.toString(),
        status: order.status,
        trackingNumber: order.shipments?.[0]?.tracking_number,
        trackingUrl: order.shipments?.[0]?.tracking_url,
      };
    } catch (error) {
      console.error('Printify create order error:', error.response?.data || error.message);
      throw error;
    }
  }

  async getOrderStatus(providerOrderId: string): Promise<ProviderOrderStatus> {
    try {
      const response = await this.client.get(
        `/shops/${this.shopId}/orders/${providerOrderId}.json`
      );

      const order = response.data;

      return {
        status: order.status,
        trackingNumber: order.shipments?.[0]?.tracking_number,
        trackingUrl: order.shipments?.[0]?.tracking_url,
      };
    } catch (error) {
      console.error('Printify status error:', error.response?.data || error.message);
      throw error;
    }
  }

  async cancelOrder(providerOrderId: string): Promise<boolean> {
    try {
      await this.client.post(`/shops/${this.shopId}/orders/${providerOrderId}/cancel.json`);
      return true;
    } catch (error) {
      console.error('Printify cancel error:', error.response?.data || error.message);
      return false;
    }
  }
}
