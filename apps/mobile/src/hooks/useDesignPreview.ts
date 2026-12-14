import type { DesignPreviewRequest, DesignPreviewResponse } from '@snapprint/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api, { errorMessage } from '../services/api';
import { editorStateKey, sanitizeEditorState, useEditorStore } from '../store/editor';

/** Debounce between edits and preview requests (the endpoint is rate limited). */
const PREVIEW_DEBOUNCE_MS = 500;

export interface DesignPreviewState {
  /** Server preview, or the local photo until the first preview arrives. */
  uri: string | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

/** Keeps a server-rendered preview (POST /designs/preview) in sync with the editor state. */
export function useDesignPreview(): DesignPreviewState {
  const editorState = useEditorStore((state) => state.editorState);
  const placeholderUri = useEditorStore((state) => state.placeholderUri);
  const preview = useEditorStore((state) => state.preview);
  const setPreview = useEditorStore((state) => state.setPreview);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestId = useRef(0);
  const latestState = useRef(editorState);
  latestState.current = editorState;

  const key = useMemo(() => (editorState ? editorStateKey(editorState) : null), [editorState]);
  const previewKey = preview?.key ?? null;
  const hasPreview = preview !== null;

  useEffect(() => {
    const id = ++requestId.current; // results of older requests are ignored
    const state = latestState.current;
    if (!key || !state || previewKey === key) {
      setLoading(false);
      return;
    }
    const timer = setTimeout(
      async () => {
        setLoading(true);
        try {
          const body: DesignPreviewRequest = { editorState: sanitizeEditorState(state) };
          const response = await api.post<DesignPreviewResponse>('/designs/preview', body);
          if (id !== requestId.current) return;
          setPreview({ uri: response.data.image, key });
          setError(null);
        } catch (err) {
          if (id !== requestId.current) return;
          setError(errorMessage(err));
        } finally {
          if (id === requestId.current) setLoading(false);
        }
      },
      hasPreview ? PREVIEW_DEBOUNCE_MS : 0
    );
    return () => clearTimeout(timer);
  }, [key, previewKey, hasPreview, attempt, setPreview]);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  return { uri: preview?.uri ?? placeholderUri, loading, error, retry };
}
