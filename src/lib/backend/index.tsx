import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Backend } from './Backend';
import { PageSkeleton } from '../../components/Page';

export const SUPABASE_CONFIGURED = !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);

let instance: Promise<Backend> | null = null;

/** Picks the implementation once: Supabase when both env vars are set, Local otherwise. */
export function getBackend(): Promise<Backend> {
  if (!instance) {
    instance = SUPABASE_CONFIGURED
      ? import('./SupabaseBackend').then((m) => new m.SupabaseBackend() as unknown as Backend)
      : import('./LocalBackend').then((m) => new m.LocalBackend());
  }
  return instance;
}

const Ctx = createContext<Backend | null>(null);

export function BackendProvider({ children }: { children: ReactNode }) {
  const [backend, setBackend] = useState<Backend | null>(null);
  useEffect(() => {
    void getBackend().then(setBackend);
  }, []);
  if (!backend) return <PageSkeleton />;
  return <Ctx.Provider value={backend}>{children}</Ctx.Provider>;
}

/** The only way the UI reaches data. Never import Supabase in components. */
export function useBackend(): Backend {
  const b = useContext(Ctx);
  if (!b) throw new Error('useBackend outside BackendProvider');
  return b;
}
