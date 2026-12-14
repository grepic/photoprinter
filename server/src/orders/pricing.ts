/** Tax is charged on goods and shipping, rounded to whole cents. */
export function computeTotals(input: {
  unitPriceCents: number;
  quantity: number;
  shippingCents: number;
  taxRatePercent: number;
}) {
  const subtotalCents = input.unitPriceCents * input.quantity;
  const taxCents = Math.round(((subtotalCents + input.shippingCents) * input.taxRatePercent) / 100);
  return {
    subtotalCents,
    shippingCents: input.shippingCents,
    taxCents,
    totalCents: subtotalCents + input.shippingCents + taxCents,
  };
}
