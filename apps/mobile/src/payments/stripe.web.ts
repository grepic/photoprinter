// Web build (browser preview): Stripe's mobile SDK does not run in a browser.
// Test payments work; real card payments are only in the phone app.
import type { ReactNode } from 'react';

export const PaymentSheetError = { Canceled: 'Canceled', Failed: 'Failed', Timeout: 'Timeout' } as const;

export function StripeProvider({ children }: { children: ReactNode; [key: string]: unknown }) {
  return children;
}

const unavailable = async () => ({
  error: { code: 'Failed', message: 'Card payments work in the phone app, not in the browser preview.' },
});

export function useStripe() {
  return { initPaymentSheet: unavailable, presentPaymentSheet: unavailable };
}
