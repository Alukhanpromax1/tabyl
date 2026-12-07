/**
 * Evidence file — the single source of truth (section 9).
 * Every number shown in the app or the README comes from here.
 * `verified: false` items show a small "тексерілуде" badge only in the demo panel / ?demo=1, never to the public.
 * Research numbers verified 7 Dec 2026. Survey: Google Form, 6–7 Dec 2026.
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

export type Feature = 'voice' | 'chat' | 'map' | 'police_card' | 'helpers' | 'calm_cards' | 'calm_guidance';

/** A survey share, always shown as "X из Y" (never a bare percentage without its base). */
export interface Share {
  x: number;
  of: number;
}

export interface Survey {
  status: 'pending' | 'ready';
  closedAt: string;
  /** everyone who answered */
  respondents: number | null;
  /** target group used for every share: parents/legal representatives + specialists */
  target: number | null;
  breakdown: { group_kk: string; group_ru: string; count: number; target: boolean }[];
  keyFindings: { share: Share; label_kk: string; label_ru: string }[];
  /** one line under the landing hero */
  headline: { share: Share; kk: string; ru: string } | null;
  quotes: { role_kk: string; role_ru: string; text: string }[];
  /** Q4 only: what the finder should know (share of 18) */
  featureRanking: { feature: Feature; share: Share; percent: number; label_kk: string; label_ru: string }[];
  /** Q6 barriers, each with our answer (privacy page «Вы спросили — мы ответили») */
  concerns: { share: Share; q_kk: string; q_ru: string; a_kk: string; a_ru: string }[];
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
      value: '20 777',
      label_kk: 'Қазақстанда динамикалық бақылаудағы АСБ бар балалар, 1.10.2026 (барлығы 21 335 адам)',
      label_ru: 'детей с РАС под динамическим наблюдением в Казахстане на 1.10.2026 (всего 21 335 человек)',
      source: 'inbusiness.kz, 2026',
      url: 'https://inbusiness.kz/ru/news/v-kazahstane-rasshiryat-pomosh-detyam-s-autizmom',
      verified: true,
    },
    {
      id: 'wandering',
      value: '49%',
      label_kk: 'аутизмі бар балалардың 49%-ы 4 жастан кейін кетіп қалуға тырысқан; 26%-ы алаңдатарлықтай ұзақ жоғалған',
      label_ru: '49% детей с аутизмом пытались уйти после 4 лет; 26% пропадали так надолго, что это вызывало тревогу',
      source: 'Anderson et al., Pediatrics, 2012',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4524545',
      verified: true,
    },
    {
      id: 'rings',
      value: '0,4 / 0,9 / 2,3 / 8,0 км',
      label_kk: 'АСБ бар адамдардың 25% / 50% / 75% / 95%-ы осы қашықтықта табылған (барлық жас, n = 233)',
      label_ru: '25% / 50% / 75% / 95% людей с РАС найдены в этом радиусе (все возрасты, n = 233)',
      source: 'Koester, Journal of Search & Rescue, 2020',
      url: 'https://journalofsar.com/wp-content/uploads/2020/04/v4-8-Koester-ASD-vTD.pdf',
      verified: true,
    },
    {
      id: 'urban_find_places',
      value: '45% / 28% / 14%',
      label_kk: 'АСБ бар адамдар қалада қайдан табылған (n = 29): ғимарат, жол, су',
      label_ru: 'где находили людей с РАС в городе (n = 29): здания, дороги, вода',
      source: 'Koester, Journal of Search & Rescue, 2020',
      url: 'https://journalofsar.com/wp-content/uploads/2020/04/v4-8-Koester-ASD-vTD.pdf',
      verified: true,
    },
    {
      id: 'drowning',
      value: '≈40×',
      label_kk: 'аутизмі бар балалардың жарақаттан қаза табу қаупі шамамен 40 есе жоғары; ең жиі өлімге әкелетін жарақат — суға бату',
      label_ru: 'дети с аутизмом примерно в 40 раз чаще погибают от травм; самая частая смертельная травма — утопление',
      source: 'Guan & Li, AJPH, 2017',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5388960/',
      verified: true,
    },
  ] as EvidenceItem[],
  /** the three inner search rings drawn on the map (same study as `rings`) */
  mapRings: {
    label_kk: 'АСБ бар адамдардың 25% / 50% / 75%-ы 0,4 / 0,9 / 2,3 км ішінде табылған',
    label_ru: '25% / 50% / 75% людей с РАС найдены в пределах 0,4 / 0,9 / 2,3 км',
  },
  survey: {
    status: 'ready',
    closedAt: '2026-12-07T23:59:00+05:00',
    respondents: 24,
    target: 19,
    breakdown: [
      { group_kk: 'Ата-ана / заңды өкіл', group_ru: 'Родители / законные представители', count: 11, target: true },
      { group_kk: 'Логопед', group_ru: 'Логопеды', count: 4, target: true },
      { group_kk: 'Дефектолог', group_ru: 'Дефектологи', count: 2, target: true },
      { group_kk: 'Психолог / ABA', group_ru: 'Психологи / ABA', count: 2, target: true },
      { group_kk: 'Басқа (тек жалпы санда)', group_ru: 'Другие (только в общем числе)', count: 5, target: false },
    ],
    keyFindings: [
      {
        share: { x: 15, of: 19 },
        label_kk: 'бала адасқан жағдайға тап болған: 6-уы өзі, 9-ы таныстарынан біледі',
        label_ru: 'сталкивались с потерей ребёнка: 6 лично, 9 знают такой случай',
      },
      {
        share: { x: 10, of: 18 },
        label_kk: 'басты қиындық: бөгде адам баламен қалай әрекет етуді білмейді',
        label_ru: 'главная трудность: посторонний не знает, как вести себя с ребёнком',
      },
      {
        share: { x: 13, of: 18 },
        label_kk: 'табушыға ең керегі — баланы не тыныштандыратынын білу',
        label_ru: 'нашедшему важнее всего знать, что успокаивает ребёнка',
      },
      {
        share: { x: 16, of: 18 },
        label_kk: 'Tabyl-ды пайдалы деп санайды (12 — өте пайдалы, 4 — пайдалы); мамандар — 8 / 8',
        label_ru: 'считают Tabyl полезным (12 — очень, 4 — скорее да); специалисты — 8 из 8',
      },
    ],
    headline: {
      share: { x: 16, of: 18 },
      kk: 'Сауалнама: 18 ата-ана мен маманның 16-сы Tabyl-ды пайдалы деп санайды',
      ru: 'Опрос: 16 из 18 родителей и специалистов считают Tabyl полезным',
    },
    quotes: [
      { role_kk: 'Психолог / ABA', role_ru: 'Психолог / ABA', text: 'Отличная и очень нужная идея! Главное, чтобы доступ к контактам родителей был защищён' },
      {
        role_kk: 'Ата-ана',
        role_ru: 'Родитель',
        text: 'Важно, чтобы посторонние не видели лишних личных данных… Полезно дублировать краткую памятку офлайн на случай плохого интернета',
      },
      { role_kk: 'Логопед', role_ru: 'Логопед', text: 'Отличный проект, у которого есть хорошее будущее!' },
    ],
    featureRanking: [
      { feature: 'calm_cards', share: { x: 13, of: 18 }, percent: 72, label_kk: 'Баланы не тыныштандырады', label_ru: 'Что успокаивает ребёнка' },
      { feature: 'police_card', share: { x: 10, of: 18 }, percent: 56, label_kk: 'Шұғыл қызметке қалай хабарласу', label_ru: 'Как вызвать экстренные службы' },
      { feature: 'chat', share: { x: 9, of: 18 }, percent: 50, label_kk: 'Ата-анамен қалай байланысу', label_ru: 'Как связаться с родителями' },
      { feature: 'calm_guidance', share: { x: 6, of: 18 }, percent: 33, label_kk: 'Баламен қалай сөйлесу', label_ru: 'Как общаться с ребёнком' },
      { feature: 'voice', share: { x: 1, of: 18 }, percent: 6, label_kk: 'Ата-ананың дауыс хабары', label_ru: 'Голосовое сообщение родителя' },
    ],
    concerns: [
      {
        share: { x: 8, of: 18 },
        q_kk: 'Деректер қауіпсіз бе?',
        q_ru: 'Безопасны ли данные?',
        a_kk: 'Тегі, мекенжайы, телефоны, диагнозы мүлде сақталмайды. QR-да тек кездейсоқ код бар. Табушы ата-ананың нөмірін көрмейді — тек чат.',
        a_ru: 'Фамилия, адрес, телефон и диагноз не хранятся вовсе. В QR только случайный код. Нашедший не видит номер родителей — только чат.',
      },
      {
        share: { x: 5, of: 18 },
        q_kk: 'Интернет болмаса?',
        q_ru: 'А если нет интернета?',
        a_kk: 'Тегтің өзінде QR астында үш белгі бар: «Сөйлемейді», «Айқайламаңыз», «102». Ашылған бет офлайн да жұмыс істейді, хабарламалар кезекке қойылады.',
        a_ru: 'На самой метке под QR три значка: «Не говорит», «Не кричите», «102». Открытая страница работает и офлайн, сообщения ждут сети.',
      },
      {
        share: { x: 3, of: 18 },
        q_kk: 'QR жұмыс істемей қалса?',
        q_ru: 'А если QR не сработает?',
        a_kk: 'Тегтегі белгілер интернетсіз де түсінікті. Ата-ана бірнеше тег тағады, ал «Жоғалды!» режимі тегсіз де іздеу жоспарын береді.',
        a_ru: 'Значки на метке понятны и без интернета. Родители носят несколько меток, а режим «Ребёнок пропал!» даёт план поиска и без метки.',
      },
      {
        share: { x: 2, of: 18 },
        q_kk: 'Цифрлық құралдарға сенім жоқ',
        q_ru: 'Нет доверия к цифровым инструментам',
        a_kk: 'Табушыға қосымша да, тіркелу де керек емес. 102 әрқашан бірінші орында: Tabyl қоңырауды ауыстырмайды, тек дайын мәтін береді.',
        a_ru: 'Нашедшему не нужны ни приложение, ни регистрация. 102 всегда на первом месте: Tabyl не заменяет звонок, а даёт готовый текст.',
      },
    ],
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
  pilot: {
    kk: '«Асыл Мирас» аутизм-орталығымен (Шымкент) байланыс бар: орталық маманы командаға көмектеседі; пилот форматын хакатоннан кейін талқылаймыз',
    ru: 'Есть контакт с аутизм-центром «Асыл Мирас» (Шымкент): специалист центра помогает команде; формат пилота обсудим после хакатона',
  },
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

/** "15 из 19" (ru) / "15 / 19" (kk: avoids case endings that depend on the number) */
export const shareText = (s: Share, lang: string) => (lang === 'ru' ? `${s.x} из ${s.of}` : `${s.x} / ${s.of}`);
