import type { TFunction } from 'i18next';
import type { Message } from './backend/types';

export type Rendered =
  | { type: 'text'; text: string }
  | { type: 'system'; text: string }
  | { type: 'location'; text: string; lat?: number; lng?: number; acc?: number | null }
  | { type: 'voice'; text: string };

/** Quick replies are stored as keys so each side reads them in its own language. */
export const FINDER_QUICK = ['with_me', 'calm', 'crying', 'where_wait'] as const;
export const PARENT_QUICK = ['coming', 'pq_thanks', 'pq_stay'] as const;

export function quickText(t: TFunction, key: string): string {
  const f = `finder.qr_${key}`;
  const s = t(f);
  return s === f ? t(`incident.${key}`) : s;
}

export function renderMessage(t: TFunction, m: Pick<Message, 'body' | 'kind' | 'sender'>): Rendered {
  if (m.kind === 'voice_played') return { type: 'voice', text: t('incident.voicePlayedMsg') };
  if (m.kind === 'location') {
    try {
      const p = JSON.parse(m.body) as { lat?: number; lng?: number; acc?: number | null; text?: string };
      return { type: 'location', text: p.text || t('incident.locationMsg'), lat: p.lat, lng: p.lng, acc: p.acc };
    } catch {
      return { type: 'location', text: t('incident.locationMsg') };
    }
  }
  if (m.body.startsWith('qr:')) return { type: 'text', text: quickText(t, m.body.slice(3)) };
  if (m.body.startsWith('sys:')) {
    const [key, json] = m.body.slice(4).split('|');
    let params: Record<string, unknown> = {};
    try {
      params = json ? (JSON.parse(json) as Record<string, unknown>) : {};
    } catch {
      /* ignore */
    }
    return { type: 'system', text: t(`sys.${key}`, params) };
  }
  return { type: m.sender === 'system' ? 'system' : 'text', text: m.body };
}
