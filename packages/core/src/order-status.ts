import type { OrderStatus } from '@snapprint/shared';

/** Order of the happy path; a status never moves backwards along it. */
const RANK: Record<OrderStatus, number> = {
  pending_payment: 0,
  payment_processing: 1,
  payment_failed: 1,
  paid: 2,
  rendering: 3,
  fulfillment_failed: 3,
  submitted_to_provider: 4,
  provider_processing: 5,
  in_production: 6,
  shipped: 7,
  delivered: 8,
  cancelled: 9,
  refunded: 9,
};

const FINAL: OrderStatus[] = ['delivered', 'cancelled', 'refunded'];

/** Statuses the worker keeps polling the provider for. */
export const ACTIVE_PROVIDER_STATUSES: OrderStatus[] = [
  'submitted_to_provider',
  'provider_processing',
  'in_production',
  'shipped',
];

/**
 * Whether a status reported by the provider should replace the current one.
 * Late or repeated provider updates must not move an order backwards.
 */
export function shouldApplyProviderStatus(current: OrderStatus, next: OrderStatus): boolean {
  if (current === next || FINAL.includes(current)) return false;
  if (next === 'cancelled' || next === 'fulfillment_failed') return true;
  return RANK[next] > RANK[current];
}

/** Order event type recorded when an order reaches a status. */
export function eventTypeFor(status: OrderStatus): string {
  switch (status) {
    case 'provider_processing':
      return 'provider_accepted';
    case 'fulfillment_failed':
      return 'fulfillment_failed';
    default:
      return status;
  }
}
