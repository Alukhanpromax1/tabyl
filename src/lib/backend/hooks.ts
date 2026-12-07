import { useCallback, useEffect, useRef, useState } from 'react';
import { useBackend } from './index';
import type { Session, Topic } from './types';

/**
 * Fetch + keep fresh: refetches when any of `topics` is pinged (BroadcastChannel / Supabase Realtime),
 * and polls every `pollMs` as a safety net (realtime can drop on mobile networks).
 */
export function useLive<T>(
  fetcher: () => Promise<T>,
  topics: (Topic | null | undefined | false | '')[],
  deps: unknown[] = [],
  pollMs = 4000,
) {
  const backend = useBackend();
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;
  const seq = useRef(0);

  const reload = useCallback(async () => {
    const my = ++seq.current;
    try {
      const v = await fetchRef.current();
      if (my === seq.current) {
        setData(v);
        setError(null);
      }
    } catch (e) {
      if (my === seq.current) setError(e);
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }, []);

  const topicKey = topics.filter(Boolean).join('|');
  useEffect(() => {
    setLoading(true);
    void reload();
    const offs = (topics.filter(Boolean) as Topic[]).map((t) => backend.subscribe(t, () => void reload()));
    const poll = backend.mode === 'supabase' && pollMs > 0 ? setInterval(() => void reload(), pollMs) : null;
    const onVis = () => document.visibilityState === 'visible' && void reload();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      offs.forEach((off) => off());
      if (poll) clearInterval(poll);
      document.removeEventListener('visibilitychange', onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backend, topicKey, reload, pollMs, ...deps]);

  return { data, error, loading, reload, setData };
}

export function useSession() {
  const backend = useBackend();
  return useLive<Session | null>(() => backend.getSession(), ['auth'], [], 0);
}
