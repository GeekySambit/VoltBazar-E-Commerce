import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { useStore } from '../context/StoreContext.jsx';

// Loads JSON from the API and reloads when the path changes.
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: '', loading: true, path });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ data: s.path === path ? s.data : null, error: '', loading: true, path }));
    api(path, { signal: controller.signal })
      .then((data) => setState({ data, error: '', loading: false, path }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ data: null, error: error.message, loading: false, path });
      });
    return () => controller.abort();
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback((data) => setState((s) => ({ ...s, data })), []);
  const current = state.path === path ? state : { data: null, error: '', loading: true };
  return { ...current, reload, setData };
}

export function useTitle(title) {
  const { store } = useStore();
  useEffect(() => {
    document.title = title ? `${title} | ${store.name}` : `${store.name}: electronics online in India`;
  }, [title, store.name]);
}
