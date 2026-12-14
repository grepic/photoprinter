import type {
  IPrintProvider,
  ProviderLineItemRef,
  ProviderOrderRequest,
  ProviderOrderResponse,
  ProviderOrderStatus,
  ProviderProduct,
  ProviderShippingRate,
  ShippingSnapshot,
} from '@snapprint/shared';

/**
 * Print provider for local development and tests. Never contacts anyone.
 * It is stateless: the order id encodes when it was created, and the status
 * moves forward with time so the whole app flow can be tried out.
 *   0-60 s   in production
 *   60-120 s shipped (with a fake tracking number)
 *   > 120 s  delivered
 */
export class MockPrintProvider implements IPrintProvider {
  readonly name = 'mock';

  constructor(private stepSeconds = 60) {}

  async listCatalog(): Promise<ProviderProduct[]> {
    return [];
  }

  async getShippingRates(
    address: ShippingSnapshot,
    items: Array<ProviderLineItemRef & { quantity: number }>,
  ): Promise<ProviderShippingRate> {
    const qty = items.reduce((s, i) => s + i.quantity, 0);
    const domestic = address.country.toUpperCase() === 'US';
    return { standard: (domestic ? 499 : 999) + Math.max(0, qty - 1) * 100, estimatedDays: domestic ? 5 : 10 };
  }

  async createOrder(order: ProviderOrderRequest): Promise<ProviderOrderResponse> {
    return { providerOrderId: `mock_${Date.now()}_${order.externalId}`, status: 'in-production' };
  }

  async findOrderByExternalId(): Promise<string | null> {
    return null;
  }

  async getOrderStatus(providerOrderId: string): Promise<ProviderOrderStatus> {
    const created = Number(providerOrderId.split('_')[1]) || Date.now();
    const elapsed = (Date.now() - created) / 1000;
    if (elapsed < this.stepSeconds) return { status: 'in-production', mappedStatus: 'in_production' };
    const tracking = {
      trackingNumber: `MOCK${String(created).slice(-8)}`,
      trackingUrl: `https://example.com/track/MOCK${String(created).slice(-8)}`,
      trackingCarrier: 'mock-post',
    };
    if (elapsed < this.stepSeconds * 2) return { status: 'fulfilled', mappedStatus: 'shipped', ...tracking };
    return { status: 'fulfilled', mappedStatus: 'delivered', ...tracking, deliveredAt: new Date().toISOString() };
  }

  async cancelOrder(): Promise<boolean> {
    return true;
  }
}
