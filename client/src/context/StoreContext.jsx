import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api.js';

const StoreContext = createContext(null);
export const useStore = () => useContext(StoreContext);

// Store name, categories and shipping rules come from the server, so one setting changes them everywhere.
export function StoreProvider({ children }) {
  const [config, setConfig] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    api('/config').then(setConfig).catch((e) => setError(e.message));
  };
  useEffect(load, []);

  if (error) {
    return (
      <div className="boot">
        <h1>The store is not responding</h1>
        <p>{error}</p>
        <button className="btn" onClick={load}>Try again</button>
      </div>
    );
  }
  if (!config) return <div className="boot"><div className="spinner" aria-label="Loading the store" /></div>;
  return <StoreContext.Provider value={config}>{children}</StoreContext.Provider>;
}
