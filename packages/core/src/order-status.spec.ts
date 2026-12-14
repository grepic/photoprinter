import { shouldApplyProviderStatus } from './order-status';

describe('shouldApplyProviderStatus', () => {
  it('moves forward only', () => {
    expect(shouldApplyProviderStatus('submitted_to_provider', 'in_production')).toBe(true);
    expect(shouldApplyProviderStatus('shipped', 'in_production')).toBe(false);
    expect(shouldApplyProviderStatus('shipped', 'shipped')).toBe(false);
    expect(shouldApplyProviderStatus('shipped', 'delivered')).toBe(true);
  });

  it('allows cancellation and problems at any time before the end', () => {
    expect(shouldApplyProviderStatus('in_production', 'cancelled')).toBe(true);
    expect(shouldApplyProviderStatus('provider_processing', 'fulfillment_failed')).toBe(true);
    expect(shouldApplyProviderStatus('delivered', 'cancelled')).toBe(false);
    expect(shouldApplyProviderStatus('refunded', 'shipped')).toBe(false);
  });
});
