/**
 * Kazakh accusative case suffix (табыс септік) for a personal name, e.g.
 * Айсұлтан → Айсұлтанды, Әлия → Әлияны, Нұрбек → Нұрбекті.
 * Rules: vowel harmony by the last vowel (back → ы, front → і);
 * after a vowel → -ны/-ні, after a voiced consonant/sonorant → -ды/-ді,
 * after a voiceless consonant → -ты/-ті.
 */
const VOWELS = 'аәеиоөұүыіэюяё';
const FRONT = 'әеиөүіэ';
const VOICELESS = 'пкқтсшщфхцчһбвгғд';
// note: final б/в/г/ғ/д are devoiced in Kazakh and take -ты/-ті.

export function kkAccusative(name: string): string {
  const word = name.trim();
  if (!word) return word;
  const lower = word.toLowerCase();
  const last = lower[lower.length - 1];
  let front = false;
  for (let i = lower.length - 1; i >= 0; i--) {
    const ch = lower[i];
    if (VOWELS.includes(ch)) {
      front = FRONT.includes(ch);
      break;
    }
  }
  // Latin-script or unknown endings: keep it simple and safe.
  if (!/[а-яәғқңөұүһіё]/i.test(last)) return `${word}-ны`;
  let suffix: string;
  if (VOWELS.includes(last) && last !== 'у' && last !== 'и') suffix = front ? 'ні' : 'ны';
  else if (VOICELESS.includes(last)) suffix = front ? 'ті' : 'ты';
  else suffix = front ? 'ді' : 'ды';
  return word + suffix;
}
