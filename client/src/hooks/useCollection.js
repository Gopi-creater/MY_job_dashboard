import { useCallback, useEffect, useRef, useState } from 'react';
import { collectionApi } from '../api/client.js';

/**
 * Tracks the backend collection run. The run itself lives on the server, so this hook only
 * polls /api/collection/status: every 1.5s while running, and once when the page opens
 * (so a run started earlier is picked up after navigating back).
 */
export function useCollection({ onFinished } = {}) {
  const [status, setStatus] = useState({ running: false, run: null });
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(false);
  const wasRunning = useRef(false);
  const finishedRef = useRef(onFinished);
  finishedRef.current = onFinished;

  const refresh = useCallback(async () => {
    try {
      const s = await collectionApi.status();
      setStatus(s);
      setError(null);
      if (wasRunning.current && !s.running) finishedRef.current?.(s.run);
      wasRunning.current = s.running;
      return s;
    } catch (e) {
      setError(e.message);
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!status.running) return undefined;
    const t = setInterval(refresh, 1500);
    return () => clearInterval(t);
  }, [status.running, refresh]);

  const start = useCallback(
    async (options) => {
      setStarting(true);
      try {
        const res = await collectionApi.start(options);
        wasRunning.current = true;
        setStatus({ running: true, run: res.run });
        return res;
      } finally {
        setStarting(false);
      }
    },
    []
  );

  const cancel = useCallback(async () => {
    await collectionApi.cancel();
    await refresh();
  }, [refresh]);

  return { ...status, error, starting, start, cancel, refresh };
}
