/** 102 texts (pure; `t` is a fixed-language i18next TFunction so both kk and ru can be produced). */
import type { Responds, Speaks } from '../backend/types';

export type T = (key: string, opts?: Record<string, unknown>) => string;

/** Adapt any i18next TFunction (typed overloads) to the simple signature used by pure helpers. */
// eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
export const asT = (t: Function): T => (key, opts) => String(t(key, opts));

export interface PoliceCardInput {
  first_name: string;
  age: number;
  speaks: Speaks;
  responds_to_name: Responds;
  attractions: string[];
  clothing_today: string;
  last_seen_text: string;
  last_seen_lat: number | null;
  last_seen_lng: number | null;
  last_seen_at: string | null;
  now: number;
  /** HH:MM formatter for the card's clock time */
  clock: (iso: string) => string;
}

/** Translate a stored chip value: known presets are i18n keys, custom chips are free text. */
export function chipLabel(t: T, value: string): string {
  const key = `chips.${value}`;
  const s = t(key);
  return s === key ? value : s;
}

/** 4 decimals (~10 m), rounded half up: 42.31955 → 42.3196 (toFixed alone gives 42.3195) */
const c4 = (x: number) => (Math.round(x * 1e4) / 1e4).toFixed(4);

export function placeLabel(t: T, text: string, lat: number | null, lng: number | null): string {
  if (lat == null || lng == null) return text;
  // street / landmark first, coordinates in brackets: «Тәуке хан даңғылы, … (42.3196, 69.5925)»
  if (text) return `${text} (${c4(lat)}, ${c4(lng)})`;
  return t('finder.placeCoords', { latitude: c4(lat), longitude: c4(lng) });
}

export function policeCard(t: T, i: PoliceCardInput): string {
  const speech = `${t(`lost.policeSpeech_${i.speaks}`)}, ${t(`lost.policeResp_${i.responds_to_name}`)}`;
  const attractsWater = i.attractions.includes('attr_water');
  let time = t('lost.policeUnknown');
  if (i.last_seen_at) {
    const n = Math.max(0, Math.round((i.now - Date.parse(i.last_seen_at)) / 60000));
    time = n < 2 ? t('lost.policeNow') : t('lost.policeAgo', { n, time: i.clock(i.last_seen_at) });
  }
  return t('lost.policeText', {
    name: i.first_name,
    age: i.age,
    ageText: t('common.ageAt', { count: i.age }),
    speech,
    clothing: i.clothing_today.trim() || t('lost.policeUnknown'),
    place: placeLabel(t, i.last_seen_text.trim(), i.last_seen_lat, i.last_seen_lng) || t('lost.policeUnknown'),
    time,
    attractions: i.attractions.length ? i.attractions.map((a) => chipLabel(t, a)).join(', ') : t('lost.policeUnknown'),
    waterLine: attractsWater ? t('lost.policeWater') : '',
  });
}

export interface FinderScriptInput {
  first_name: string;
  age: number;
  speaks: Speaks;
  place_text: string;
  lat: number | null;
  lng: number | null;
}

/** "Мен [мекенжай/координаттар] жерінде шамамен 7 жастағы сөйлемейтін баланы таптым…" */
export function finderScript(t: T, i: FinderScriptInput): string {
  const place = placeLabel(t, i.place_text.trim(), i.lat, i.lng) || t('finder.placeUnknown');
  return t('finder.script', {
    place,
    age: i.age,
    ageText: t('common.age', { count: i.age }),
    speech: t(`finder.speech_${i.speaks}`),
    name: i.first_name,
  });
}
