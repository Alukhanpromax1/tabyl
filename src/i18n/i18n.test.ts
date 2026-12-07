import { describe, expect, it } from 'vitest';
import kk from './kk.json';
import ru from './ru.json';

type Dict = { [k: string]: string | Dict };

/** Flatten nested keys and fold plural suffixes (_one/_few/_many/_other) into the base key. */
function keys(d: Dict, prefix = ''): Set<string> {
  const out = new Set<string>();
  for (const [k, v] of Object.entries(d)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out.add(path.replace(/_(one|few|many|other)$/, ''));
    else keys(v, path).forEach((x) => out.add(x));
  }
  return out;
}

function values(d: Dict): string[] {
  return Object.values(d).flatMap((v) => (typeof v === 'string' ? [v] : values(v)));
}

describe('i18n dictionaries', () => {
  const kkKeys = keys(kk as Dict);
  const ruKeys = keys(ru as Dict);

  it('kk and ru have exactly the same keys', () => {
    expect([...kkKeys].filter((k) => !ruKeys.has(k))).toEqual([]);
    expect([...ruKeys].filter((k) => !kkKeys.has(k))).toEqual([]);
  });

  it('uses the exact key strings from the brief', () => {
    expect(kk.finder.notify).toBe('Отбасына хабарлау');
    expect(kk.finder.call102).toBe('102-ге қоңырау');
    expect(kk.parent.lostButton).toBe('Жоғалды!');
    expect(kk.parent.statusSafe).toBe('Қауіпсіз');
    expect(kk.landing.ctaDemo).toBe('Демо режимін ашу');
  });

  it('never mentions a diagnosis', () => {
    const all = [...values(kk as Dict), ...values(ru as Dict)].join(' ').toLowerCase();
    for (const banned of ['аутизм', 'autism', 'рас ', 'асб', 'диагноз:']) {
      expect(all.includes(banned), banned).toBe(false);
    }
  });

  it('has no empty strings (except intentionally empty speech modifiers)', () => {
    const empty = [...values(kk as Dict), ...values(ru as Dict)].filter((v) => v === '');
    expect(empty.length).toBeLessThanOrEqual(2); // finder.speech_yes in kk and ru
  });
});
