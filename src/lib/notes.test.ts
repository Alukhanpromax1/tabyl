import { describe, expect, it } from 'vitest';
import { noteFor } from './notes';

describe('noteFor', () => {
  const both = { notes_for_finder_kk: 'Қолынан ұстамаңыз', notes_for_finder_ru: 'Не хватайте за руку' };
  it('shows only the reader’s language', () => {
    expect(noteFor(both, 'kk')).toBe('Қолынан ұстамаңыз');
    expect(noteFor(both, 'ru')).toBe('Не хватайте за руку');
  });
  it('falls back to the other language', () => {
    expect(noteFor({ notes_for_finder_kk: 'Тек қазақша', notes_for_finder_ru: ' ' }, 'ru')).toBe('Тек қазақша');
    expect(noteFor({ notes_for_finder_kk: '', notes_for_finder_ru: 'Только русский' }, 'kk')).toBe('Только русский');
    expect(noteFor({ notes_for_finder_kk: '', notes_for_finder_ru: '' }, 'kk')).toBe('');
  });
});
