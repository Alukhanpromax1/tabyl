import type { TFunction } from 'i18next';

export const clock = (iso: string | number | Date) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** "Бүгін 14:32" / "Кеше 09:10" / "03.12, 14:32" */
export function whenLabel(t: TFunction, iso: string, now = new Date()): string {
  const d = new Date(iso);
  const time = clock(d);
  if (sameDay(d, now)) return t('common.today', { time });
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (sameDay(d, y)) return t('common.yesterday', { time });
  const date = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
  return t('common.dateTime', { date, time });
}

/** "350 м" / "1,2 км" */
export function distLabel(t: TFunction, m: number): string {
  if (m < 1000) return t('common.meters', { count: Math.max(10, Math.round(m / 10) * 10) });
  return t('common.km', { value: (m / 1000).toFixed(1).replace('.', ',') });
}

/** Elapsed "12:05" or "1:02:05" */
export function elapsed(fromIso: string, now = Date.now()): string {
  const s = Math.max(0, Math.floor((now - Date.parse(fromIso)) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  return `${h ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`;
}
