import type { CreatePaymentIntentRequest, CreatePaymentIntentResponse } from '@snapprint/shared';
import { PaymentSheetError, useStripe } from '@stripe/stripe-react-native';
import { useState } from 'react';
import { APP_SCHEME } from '../config/env';
import api from '../services/api';
import { useConfigStore } from '../store/config';
import { confirmAsync } from '../utils/dialogs';
import { formatMoney } from '../utils/format';

interface PaymentState {
  /** Creates (or reuses) the order and collects the payment. Resolves the order id, or null if cancelled. */
  pay: (request: CreatePaymentIntentRequest) => Promise<string | null>;
  paying: boolean;
}

export function usePayment(): PaymentState {
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const config = useConfigStore((state) => state.config);
  const [paying, setPaying] = useState(false);

  const pay = async (request: CreatePaymentIntentRequest): Promise<string | null> => {
    setPaying(true);
    try {
      // Safe to repeat: the server reuses the pending order for the same design, variant, quantity and address.
      const { data } = await api.post<CreatePaymentIntentResponse>('/payments/create-intent', request);

      if (data.paymentMode === 'mock') {
        const confirmed = await confirmAsync({
          title: 'Test payment',
          message: `Test payment, no money is charged.\n\nTotal: ${formatMoney(data.amountCents, data.currency)}`,
          confirmText: 'Confirm',
        });
        if (!confirmed) return null;
        await api.post('/payments/mock-confirm', { orderId: data.orderId });
        return data.orderId;
      }

      if (!data.clientSecret) {
        throw new Error('The payment could not be started. Please try again.');
      }
      if (config?.paymentMode !== 'stripe' || !config.stripePublishableKey) {
        throw new Error('Card payments are not available in this session. Please restart the app and try again.');
      }
      const init = await initPaymentSheet({
        paymentIntentClientSecret: data.clientSecret,
        merchantDisplayName: 'SnapPrint Pro',
        returnURL: `${APP_SCHEME}://stripe-redirect`,
      });
      if (init.error) {
        throw new Error(init.error.message);
      }
      const result = await presentPaymentSheet();
      if (result.error) {
        if (result.error.code === PaymentSheetError.Canceled) return null;
        throw new Error(result.error.message);
      }
      return data.orderId;
    } finally {
      setPaying(false);
    }
  };

  return { pay, paying };
}
