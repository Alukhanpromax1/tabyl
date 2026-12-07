import { describe, expect, it } from 'vitest';
import i18next from 'i18next';
import kk from '../../i18n/kk.json';
import ru from '../../i18n/ru.json';
import { asT, finderScript, policeCard } from './index';

const i18n = i18next.createInstance();
await i18n.init({ resources: { kk: { translation: kk }, ru: { translation: ru } }, lng: 'kk', interpolation: { escapeValue: false } });
const tkk = asT(i18n.getFixedT('kk'));
const tru = asT(i18n.getFixedT('ru'));

const now = Date.parse('2026-12-11T10:30:00Z');
const input = {
  first_name: 'Айсұлтан',
  age: 7,
  speaks: 'no' as const,
  responds_to_name: 'no' as const,
  attractions: ['attr_water', 'attr_cars', 'лифт'],
  clothing_today: 'көк күртеше, сұр шалбар',
  last_seen_text: 'Тәуелсіздік саябағы',
  last_seen_lat: 42.3,
  last_seen_lng: 69.6,
  last_seen_at: new Date(now - 10 * 60000).toISOString(),
  now,
  clock: () => '15:20',
};

describe('102 police card', () => {
  it('kk: name, age, speech, clothing, place/time, attractions with water first', () => {
    const s = policeCard(tkk, input);
    expect(s).toContain('Айсұлтан, 7 жаста');
    expect(s).toContain('сөйлемейді, атына жауап бермейді');
    expect(s).toContain('көк күртеше');
    expect(s).toContain('Тәуелсіздік саябағы');
    expect(s).toContain('10 минут бұрын (15:20)');
    expect(s).toContain('Су (фонтан, арық), Көлік, лифт');
    expect(s).toContain('Суға жақын жерлерді бірінші тексеріңіз');
  });
  it('ru: plural age and translated chips', () => {
    const s = policeCard(tru, input);
    expect(s).toContain('Айсұлтан, 7 лет');
    expect(s).toContain('не говорит, не откликается на имя');
    expect(s).toContain('Вода (фонтаны, арыки)');
    expect(policeCard(tru, { ...input, age: 2 })).toContain('2 года');
  });
  it('never includes a diagnosis', () => {
    expect(policeCard(tkk, input).toLowerCase()).not.toMatch(/аутизм|асб|рас\b/);
  });
});

describe('finder 102 script', () => {
  it('auto-fills place, age, speech and name (kk)', () => {
    const s = finderScript(tkk, { first_name: 'Айсұлтан', age: 7, speaks: 'no', place_text: 'Мега алдында', lat: null, lng: null });
    expect(s).toBe(
      'Мен Мега алдында жерінде шамамен 7 жастағы сөйлемейтін баланы таптым. Аты — Айсұлтан. Ол менімен бірге, қауіпсіз. Ата-анасына QR арқылы хабар жібердім.',
    );
  });
  it('uses coordinates when there is no text (ru)', () => {
    const s = finderScript(tru, { first_name: 'Айсұлтан', age: 7, speaks: 'no', place_text: '', lat: 42.31, lng: 69.59 });
    expect(s).toContain('координаты 42.31000, 69.59000');
    expect(s).toContain('неговорящий ребёнок, на вид около 7 лет');
  });
});
