import { describe, expect, it } from 'vitest';
import kk from '../../i18n/kk.json';
import ru from '../../i18n/ru.json';
import { formatPlace } from './reverse';
import { finderScript, placeLabel, type T } from '../police';

const tFor = (dict: Record<string, unknown>): T => (key, opts = {}) => {
  let v = key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], dict);
  if (typeof v !== 'string') return key;
  for (const [k, x] of Object.entries(opts)) v = (v as string).split(`{{${k}}}`).join(String(x));
  return v as string;
};

// what Nominatim returned for the demo point (Shymkent, «Технологический» stop)
const STOP = { name: 'Технологический', category: 'highway', type: 'bus_stop', address: { road: 'Тәуке хан даңғылы', city: 'Шымкент' } };

describe('reverse geocoding → 102 text', () => {
  it('street first, then the landmark', () => {
    expect(formatPlace(tFor(kk), STOP)).toBe('Тәуке хан даңғылы, «Технологический» аялдамасы маңында');
    expect(formatPlace(tFor(ru), { ...STOP, address: { road: 'Проспект Тауке хана' } })).toBe('Проспект Тауке хана, рядом с остановкой «Технологический»');
  });
  it('coordinates go in brackets after the place', () => {
    const place = formatPlace(tFor(kk), STOP);
    expect(placeLabel(tFor(kk), place, 42.31955, 69.59254)).toBe('Тәуке хан даңғылы, «Технологический» аялдамасы маңында (42.3196, 69.5925)');
  });
  it('falls back to coordinates only when nothing is known', () => {
    expect(formatPlace(tFor(kk), null)).toBe('');
    const s = finderScript(tFor(kk), { first_name: 'А', age: 7, speaks: 'no', place_text: '', lat: 42.31955, lng: 69.59254 });
    expect(s).toContain('42.3196, 69.5925');
  });
});
