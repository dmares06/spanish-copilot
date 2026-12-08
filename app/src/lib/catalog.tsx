/** The scenario library, languages and levels, loaded once and kept for offline browsing. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { api } from './api';
import type { Catalog } from './types';

const STORAGE_KEY = 'copiloto.catalog.v1';

type CatalogState = { catalog: Catalog | null; error: string | null; reload: () => void };
const CatalogContext = createContext<CatalogState>({ catalog: null, error: null, reload: () => {} });

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchCatalog = useCallback(() => {
    api
      .catalog()
      .then((fresh) => {
        setCatalog(fresh);
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(fresh)).catch(() => {});
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    // Show the saved copy immediately, then refresh it.
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => raw && setCatalog((current) => current ?? JSON.parse(raw)))
      .catch(() => {});
    fetchCatalog();
  }, [fetchCatalog]);
  const reload = useCallback(() => (setError(null), fetchCatalog()), [fetchCatalog]);

  return <CatalogContext.Provider value={{ catalog, error, reload }}>{children}</CatalogContext.Provider>;
}

export const useCatalog = () => useContext(CatalogContext);
