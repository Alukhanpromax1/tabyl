/**
 * Offline outbox for the public pages: a message that fails to send is kept in localStorage,
 * shown with a visible "sending…" status and retried when the connection returns.
 */
import { create } from 'zustand';

export interface OutboxItem {
  id: string;
  scope: string; // e.g. "finder:<token>:<incidentId>"
  body: string;
  kind: 'text' | 'location' | 'voice_played';
  created_at: string;
  failed?: boolean;
}

const KEY = 'tabyl:outbox';
const load = (): OutboxItem[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as OutboxItem[];
  } catch {
    return [];
  }
};

export const useOutbox = create<{ items: OutboxItem[] }>(() => ({ items: load() }));
const save = (items: OutboxItem[]) => {
  useOutbox.setState({ items });
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* ignore */
  }
};

type Sender = (item: OutboxItem) => Promise<void>;
const senders = new Map<string, Sender>();

export function registerSender(scope: string, send: Sender) {
  senders.set(scope, send);
  void flush();
  return () => {
    senders.delete(scope);
  };
}

/** Try to send now; on failure queue it. */
export async function sendOrQueue(scope: string, body: string, kind: OutboxItem['kind'], send: Sender) {
  const item: OutboxItem = { id: crypto.randomUUID?.() ?? String(Math.random()), scope, body, kind, created_at: new Date().toISOString() };
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('offline');
    await send(item);
  } catch {
    save([...useOutbox.getState().items, item]);
  }
}

let flushing = false;
export async function flush() {
  if (flushing) return;
  flushing = true;
  try {
    for (const item of [...useOutbox.getState().items]) {
      const send = senders.get(item.scope);
      if (!send) continue;
      try {
        await send(item);
        save(useOutbox.getState().items.filter((i) => i.id !== item.id));
      } catch {
        save(useOutbox.getState().items.map((i) => (i.id === item.id ? { ...i, failed: true } : i)));
        break;
      }
    }
  } finally {
    flushing = false;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void flush());
  setInterval(() => void flush(), 10000);
}
