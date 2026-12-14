import { useFocusEffect } from 'expo-router';
import { DependencyList, useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../services/api';

interface Options {
  /** Reload silently every time the screen comes back into focus. */
  refetchOnFocus?: boolean;
}

export interface RemoteData<T> {
  data: T | null;
  /** First load in progress (no data yet). */
  loading: boolean;
  /** Pull-to-refresh in progress. */
  refreshing: boolean;
  error: string | null;
  /** Reload without spinners (polling, focus). */
  reload: () => Promise<void>;
  /** Reload showing the pull-to-refresh spinner. */
  refresh: () => Promise<void>;
}

type Mode = 'initial' | 'refresh' | 'silent';

/** Loads data from the API with loading, error, refresh and stale-response handling. */
export function useRemoteData<T>(
  fetcher: () => Promise<T>,
  deps: DependencyList,
  { refetchOnFocus = false }: Options = {}
): RemoteData<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const mounted = useRef(true);
  const hasData = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const stableFetcher = useCallback(fetcher, deps);

  const load = useCallback(
    async (mode: Mode) => {
      const id = ++requestId.current;
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      try {
        const result = await stableFetcher();
        if (!mounted.current || id !== requestId.current) return;
        hasData.current = true;
        setData(result);
        setError(null);
      } catch (err) {
        if (!mounted.current || id !== requestId.current) return;
        setError(errorMessage(err));
      } finally {
        if (mounted.current && id === requestId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [stableFetcher]
  );

  useEffect(() => {
    if (!refetchOnFocus) {
      hasData.current = false;
      void load('initial');
    }
  }, [load, refetchOnFocus]);

  useFocusEffect(
    useCallback(() => {
      if (refetchOnFocus) {
        void load(hasData.current ? 'silent' : 'initial');
      }
    }, [load, refetchOnFocus])
  );

  const reload = useCallback(() => load('silent'), [load]);
  const refresh = useCallback(() => load('refresh'), [load]);

  return { data, loading, refreshing, error, reload, refresh };
}
