import { computeTotals } from './pricing';

describe('computeTotals', () => {
  it('adds shipping and tax on goods plus shipping', () => {
    expect(computeTotals({ unitPriceCents: 399, quantity: 3, shippingCents: 499, taxRatePercent: 8.25 })).toEqual({
      subtotalCents: 1197,
      shippingCents: 499,
      taxCents: 140,
      totalCents: 1836,
    });
  });

  it('has no tax line at 0 %', () => {
    expect(computeTotals({ unitPriceCents: 1000, quantity: 1, shippingCents: 0, taxRatePercent: 0 }).taxCents).toBe(0);
  });
});
