import { describe, expect, it } from 'vitest';
import { kkAccusative } from './kazakh';

describe('kkAccusative (табыс септік for names in alerts)', () => {
  it('back vowel + sonorant → -ды', () => {
    expect(kkAccusative('Айсұлтан')).toBe('Айсұлтанды');
    expect(kkAccusative('Ерлан')).toBe('Ерланды');
  });
  it('front vowel + voiceless consonant → -ті', () => {
    expect(kkAccusative('Нұрбек')).toBe('Нұрбекті');
  });
  it('back vowel + voiceless consonant → -ты', () => {
    expect(kkAccusative('Асқат')).toBe('Асқатты');
  });
  it('final vowel → -ны / -ні', () => {
    expect(kkAccusative('Әлия')).toBe('Әлияны');
    expect(kkAccusative('Әсем')).toBe('Әсемді');
    expect(kkAccusative('Айгерім')).toBe('Айгерімді');
    expect(kkAccusative('Дана')).toBe('Дананы');
  });
  it('trims and tolerates empty input', () => {
    expect(kkAccusative('  Мадина ')).toBe('Мадинаны');
    expect(kkAccusative('')).toBe('');
  });
});
