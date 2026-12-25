import { useCallback, useEffect, useState } from 'react';

export interface Loaded<T> {
  data: T | null;
  /** Why it failed, in words that can be shown. */
  error: string | null;
  retry: () => void;
}

/** Load something once `ready`, and again whenever `key` changes or someone asks to retry. */
export function useLoad<T>(key: string, load: () => Promise<T>, ready = true): Loaded<T> {
  const [state, setState] = useState<{ key: string; data: T | null; error: string | null }>({ key, data: null, error: null });
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!ready) return;
    let gone = false;
    setState({ key, data: null, error: null });
    load().then(
      (data) => { if (!gone) setState({ key, data, error: null }); },
      (e: unknown) => { if (!gone) setState({ key, data: null, error: e instanceof Error ? e.message : 'It didn’t load.' }); },
    );
    return () => { gone = true; };
    // `load` is a new function on every render; `key` says when it means something new.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready, tries]);

  const retry = useCallback(() => setTries((n) => n + 1), []);
  // An answer for the previous key is not an answer for this one.
  return state.key === key ? { data: state.data, error: state.error, retry } : { data: null, error: null, retry };
}
