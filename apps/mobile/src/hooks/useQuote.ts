import type { QuoteRequest, QuoteResponse } from '@snapprint/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import api, { errorMessage } from '../services/api';

const QUOTE_DEBOUNCE_MS = 300;

interface QuoteState {
  quote: QuoteResponse | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

/** Live price quote (POST /orders/quote) for the selected variant, quantity and address. */
export function useQuote(variantId: string | undefined, quantity: number, addressId: string | null): QuoteState {
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    const id = ++requestId.current;
    if (!variantId || !addressId) {
      setQuote(null);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const body: QuoteRequest = { productVariantId: variantId, quantity, addressId };
        const response = await api.post<QuoteResponse>('/orders/quote', body);
        if (id !== requestId.current) return;
        setQuote(response.data);
        setError(null);
      } catch (err) {
        if (id !== requestId.current) return;
        setQuote(null);
        setError(errorMessage(err));
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    }, QUOTE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [variantId, quantity, addressId, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  return { quote, loading, error, retry };
}
