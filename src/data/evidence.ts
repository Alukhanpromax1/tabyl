/**
 * Evidence file — the single source of truth (section 9).
 * Every number shown in the app or the README comes from here.
 * `verified: false` items show a small "тексерілуде" badge only in the demo panel / ?demo=1, never to the public.
 * Update after the survey closes: set survey.status = 'ready' and fill the fields.
 */

export interface EvidenceItem {
  id: string;
  value: string;
  label_kk: string;
  label_ru: string;
  source: string;
  url: string;
  verified: boolean;
}

export type Feature = 'voice' | 'chat' | 'map' | 'police_card' | 'helpers' | 'calm_cards';

export interface Survey {
  status: 'pending' | 'ready';
  closedAt: string;
  respondents: number | null;
  breakdown: { group: string; count: number }[];
  keyFindings: { value: string; label_kk: string; label_ru: string }[];
  quotes: string[];
  featureRanking: { feature: Feature; percent: number }[];
  formUrl: string;
}

export interface Competitor {
  name: string;
  has: { noInstall: boolean; guidance: boolean; privacy: boolean; searchPlan: boolean };
}

export const evidence = {
  problem: [
    {
      id: 'kz_asd_children',
      value: '17 196',
      label_kk: 'Қазақстанда 2026 жылы бақылаудағы АСБ бар балалар',
      label_ru: 'Детей с РАС на учёте в Казахстане, 2026',
      source: 'Ресми статистика [ТЕКСЕР]',
      url: '',
      verified: false,
    },
    {
      id: 'wandering',
      value: '≈49%',
      label_kk: 'аутизмі бар балалардың шамамен жартысы 4 жастан кейін кем дегенде бір рет адасқан/қашып кеткен',
      label_ru: 'около половины детей с аутизмом хотя бы раз уходили/терялись после 4 лет',
      source: 'Anderson et al., Pediatrics, 2012',
      url: 'https://doi.org/10.1542/peds.2012-0762',
      verified: false,
    },
    {
      id: 'rings',
      value: '0.4 / 0.9 / 2.3 км',
      label_kk: 'табылған балалардың 25% / 50% / 75% осы қашықтықта',
      label_ru: '25% / 50% / 75% найденных детей в этом радиусе',
      source: 'Koester, Lost Person Behavior (ISRID data) [ТЕКСЕР]',
      url: '',
      verified: false,
    },
    {
      id: 'urban_find_places',
      value: '45% / 28% / 14%',
      label_kk: 'қалада табылған жерлер: ғимарат/аула, жол, су',
      label_ru: 'места находок в городе: здания/дворы, дороги, вода',
      source: 'Koester [ТЕКСЕР]',
      url: '',
      verified: false,
    },
    {
      id: 'drowning',
      value: '[ТЕКСЕР]',
      label_kk: 'адасу салдарынан болған өлім жағдайларының көбі — суға бату',
      label_ru: 'большинство смертей при уходе — утопления',
      source: 'Guan & Li, AJPH, 2017 [ТЕКСЕР]',
      url: '',
      verified: false,
    },
  ] as EvidenceItem[],
  survey: {
    status: 'pending', // 'pending' | 'ready'
    closedAt: '2026-12-08T12:00:00+05:00',
    respondents: null, // number
    breakdown: [], // [{ group: 'Ата-ана', count: n }, ...]
    keyFindings: [], // [{ value: '72%', label_kk: '...', label_ru: '...' }]
    quotes: [], // anonymous short quotes, max 3, no names
    featureRanking: [], // [{ feature: 'voice' | 'chat' | 'map' | 'police_card' | 'helpers' | 'calm_cards', percent: n }]
    formUrl: 'https://forms.gle/u8ypeMvSEeovCwXJ6',
  } as Survey,
  interviews: [] as { role: string; insight_kk: string; insight_ru: string }[],
  competitors: [
    { name: 'ID-білезік / телефон нөмірі жазылған белгі', has: { noInstall: true, guidance: false, privacy: false, searchPlan: false } },
    { name: 'GPS-трекер (AngelSense т.б.)', has: { noInstall: false, guidance: false, privacy: true, searchPlan: false } },
    { name: 'QR-белгілер (Scan Me Home т.б.)', has: { noInstall: true, guidance: false, privacy: false, searchPlan: false } },
    { name: 'Aman ID (Қостанай)', has: { noInstall: true, guidance: false, privacy: true, searchPlan: false } },
    { name: 'Tabyl', has: { noInstall: true, guidance: true, privacy: true, searchPlan: true } },
  ] as Competitor[],
  future: [
    { kk: 'Киімге тігілетін мата белгі, жапсырма, білезік', ru: 'Тканевые метки, наклейки, браслеты' },
    { kk: 'NFC — телефонды белгіге жақындату', ru: 'NFC — поднести телефон к метке' },
    { kk: 'Смарт-сағатта QR көрсету', ru: 'QR на экране смарт-часов' },
    { kk: 'Жеке мобильді қосымша және push-хабарламалар', ru: 'Мобильное приложение и push-уведомления' },
    { kk: 'Полиция жүйесімен және Aman ID-мен интеграция', ru: 'Интеграция с полицией и Aman ID' },
    { kk: 'Деменциясы бар қарт адамдарға кеңейту', ru: 'Расширение на пожилых людей с деменцией' },
  ],
  // The last line of section 9 was cut off in the brief's PDF; reconstructed — see DECISIONS.md.
  pilot: { kk: 'Шымкентте 30 отбасымен пилот', ru: 'Пилот с 30 семьями в Шымкенте' },
};

// ── helpers (Landing, About, README badges read from these) ──────────────

export const problemItem = (id: string) => evidence.problem.find((p) => p.id === id);
export const evidenceLabel = (item: { label_kk: string; label_ru: string }, lang: string) =>
  lang === 'ru' ? item.label_ru : item.label_kk;
/** Value without the internal "[ТЕКСЕР]" marker; null when the number itself is still unknown. */
export const publicValue = (item: EvidenceItem): string | null =>
  item.value.includes('[ТЕКСЕР]') ? null : item.value;
export const publicSource = (item: EvidenceItem) => item.source.replace(/\s*\[ТЕКСЕР\]/g, '');
export const unverifiedCount = () => evidence.problem.filter((p) => !p.verified).length;
export const surveyVisible = () => evidence.survey.status !== 'pending';
/** Stats shown on the landing page (only items with a known value). */
export const landingStats = () =>
  (['wandering', 'rings', 'urban_find_places'] as const)
    .map(problemItem)
    .filter((p): p is EvidenceItem => !!p && publicValue(p) !== null);
