/** Prints a Markdown summary of src/data/evidence.ts (for the README / pitch notes). */
import { evidence, publicSource, publicValue } from '../src/data/evidence.ts';

const lines: string[] = ['| Көрсеткіш / Показатель | Мән | Дереккөз | Тексерілген |', '|---|---|---|---|'];
for (const p of evidence.problem) {
  lines.push(`| ${p.label_kk} | ${publicValue(p) ?? '—'} | ${p.url ? `[${publicSource(p)}](${p.url})` : publicSource(p)} | ${p.verified ? '✓' : 'тексерілуде'} |`);
}
lines.push('', `Сауалнама: ${evidence.survey.status}`);
console.log(lines.join('\n'));
