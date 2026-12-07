import type { Child, PublicTag } from './backend/types';

/** The parent's note in the reader's language, falling back to the other one. */
export function noteFor(c: Pick<Child | PublicTag, 'notes_for_finder_kk' | 'notes_for_finder_ru'>, lang: string): string {
  const kk = (c.notes_for_finder_kk ?? '').trim();
  const ru = (c.notes_for_finder_ru ?? '').trim();
  return lang === 'ru' ? ru || kk : kk || ru;
}
