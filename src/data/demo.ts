/**
 * Demo characters — fictional only, never real data (section 6). Seeded in both backends.
 */
import type { ChildInput } from '../lib/backend/types';

export const DEMO_EMAIL = 'demo@tabyl.kz';
export const DEMO_PASSWORD = 'tabyl-demo-2026';
export const DEMO_PARENT_NAME = 'Айгерім';
export const DEMO_FINDER_NAME = 'Данияр';
export const DEMO_HELPER_NAMES = ['Ерлан (көрші)', 'Мадина (волонтер)', 'Асқар (күзетші)'];

/** Fixed demo tag token so a printed QR keeps working after "Reset demo". Random, not derived from the name. */
export const DEMO_TOKEN = 'Tb7kQ2xV9pLw4rTz8bNc3a';
/** backup code printed under the demo QR */
export const DEMO_CODE = 'Q7K2XA';

export const DEMO_IDS = {
  parent: '00000000-0000-4000-8000-00000000a1a1',
  child: '00000000-0000-4000-8000-00000000c1c1',
  tag: '00000000-0000-4000-8000-00000000d1d1',
};

export const DEMO_CHILD: ChildInput = {
  first_name: 'Айсұлтан',
  age: 7,
  speaks: 'no',
  responds_to_name: 'no',
  fears: ['fear_loud', 'fear_touch', 'fear_crowds'],
  calms: ['calm_parent_voice', 'calm_quiet', 'calm_toy_car'],
  attractions: ['attr_water', 'attr_cars', 'attr_elevators'],
  notes_for_finder_kk: 'Ол сөйлемейді, бірақ бәрін түсінеді. Қолынан ұстамаңыз, жанында тұрыңыз.',
  notes_for_finder_ru: 'Он не говорит, но всё понимает. Не хватайте за руку, просто будьте рядом.',
};

/** Placeholder voice clips: generated soft tones (scripts/sounds.ts) + visible transcript. */
export const DEMO_CLIPS = [
  { label: 'Айсұлтан, мама келе жатыр', file: 'sounds/voice-1.wav', duration_s: 3 },
  { label: 'Айсұлтан, мен сені жақсы көремін, тыныш отыр', file: 'sounds/voice-2.wav', duration_s: 4 },
];

/**
 * Default last-seen point: «Технологический» bus stop on Тәуке хан даңғылы, central Shymkent —
 * ~350 m from the Қызғалдақ (Tulip) fountain and ~300 m from the fountains by ЦУМ.
 * Picked with the Overpass API during development (see DECISIONS.md).
 */
export const DEMO_LAST_SEEN = {
  lat: 42.31955,
  lng: 69.59254,
  text: { kk: '«Технологический» аялдамасы, Тәуке хан даңғылы', ru: 'остановка «Технологический», пр. Тауке хана' },
};

/** Where Данияр is when he scans (by the Tulip fountain). */
export const DEMO_FINDER_POINT = { lat: 42.32042, lng: 69.58925, accuracy_m: 14 };
export const DEMO_FINDER_PLACE = { kk: 'Қызғалдақ субұрқағы жанында', ru: 'у фонтана «Тюльпан»' };

/** Simulated parent position for the "350 м" distance in the demo (≈350 m from the finder). */
export const DEMO_PARENT_POINT = { lat: 42.32292, lng: 69.59178 };

export const DEMO_CLOTHING = {
  kk: 'Көк күртеше, сұр шалбар, қызыл рюкзак',
  ru: 'Синяя куртка, серые штаны, красный рюкзак',
};

/** Map default centre fallback. */
export const MAP_DEFAULT_CENTER = { lat: 42.3417, lng: 69.5901 };
