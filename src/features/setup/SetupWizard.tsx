import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronLeft, Ear, Minus, Mic, MessageCircle, MessageCircleOff, MessagesSquare, Plus, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import { useBackend } from '../../lib/backend';
import { useLive } from '../../lib/backend/hooks';
import type { Child, ChildInput, Responds, Speaks } from '../../lib/backend/types';
import { RequireSession } from '../parent/ParentLayout';
import { Button } from '../../components/Button';
import { Chip, RemovableChip } from '../../components/Chip';
import { Field, TextArea } from '../../components/Field';
import { LangSwitch } from '../../components/TopBar';
import { PageSkeleton } from '../../components/Page';
import { Recorder } from '../../components/Recorder';
import { VoicePlayer } from '../../components/VoicePlayer';
import { ChildAvatar, OnboardTag } from '../../illustrations';
import { chipLabel, asT } from '../../lib/police';
import { toast } from '../../components/Toast';

export const FEARS = ['fear_loud', 'fear_touch', 'fear_crowds', 'fear_light', 'fear_dogs', 'fear_strangers'];
export const CALMS = ['calm_parent_voice', 'calm_quiet', 'calm_toy', 'calm_toy_car', 'calm_music', 'calm_drink'];
export const ATTRACTIONS = ['attr_water', 'attr_cars', 'attr_elevators', 'attr_lights', 'attr_animals', 'attr_roads'];
const TOTAL = 5;

const EMPTY: ChildInput = {
  first_name: '',
  age: 6,
  speaks: 'no',
  responds_to_name: 'no',
  fears: [],
  calms: [],
  attractions: [],
  notes_for_finder_kk: '',
  notes_for_finder_ru: '',
};

const fromChild = (c: Child): ChildInput => ({
  first_name: c.first_name,
  age: c.age,
  speaks: c.speaks,
  responds_to_name: c.responds_to_name,
  fears: c.fears,
  calms: c.calms,
  attractions: c.attractions,
  notes_for_finder_kk: c.notes_for_finder_kk,
  notes_for_finder_ru: c.notes_for_finder_ru,
});

function ChipSet({ options, value, onChange, label }: { options: string[]; value: string[]; onChange: (v: string[]) => void; label: string }) {
  const { t } = useTranslation();
  const tt = asT(t);
  const [custom, setCustom] = useState('');
  const extras = value.filter((v) => !options.includes(v));
  const toggle = (k: string) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  const add = () => {
    const c = custom.trim().slice(0, 30);
    if (c && !value.includes(c)) onChange([...value, c]);
    setCustom('');
  };
  return (
    <fieldset>
      <legend className="mb-2.5 text-[17px] font-bold text-text">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((k) => (
          <Chip key={k} selected={value.includes(k)} onClick={() => toggle(k)}>
            {chipLabel(tt, k)}
          </Chip>
        ))}
        {extras.map((x) => (
          <RemovableChip key={x} label={t('setup.removeChip', { label: x })} onRemove={() => toggle(x)}>
            {x}
          </RemovableChip>
        ))}
      </div>
      <div className="mt-2.5 flex gap-2">
        <input
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={t('setup.customPh')}
          aria-label={`${label}: ${t('setup.customPh')}`}
          maxLength={30}
          className="min-h-12 min-w-0 flex-1 rounded-full border-2 border-dashed border-line bg-surface px-4 text-[16px] text-text placeholder:text-muted focus:border-primary focus:outline-none"
        />
        <button
          type="button"
          onClick={add}
          disabled={!custom.trim()}
          className="inline-flex min-h-12 items-center gap-1 rounded-full bg-primary-soft px-4 text-[15px] font-semibold text-primary-ink disabled:opacity-50"
        >
          <Plus className="size-4" aria-hidden="true" />
          {t('setup.addChip')}
        </button>
      </div>
    </fieldset>
  );
}

function OptionCard({ selected, onClick, icon, title }: { selected: boolean; onClick: () => void; icon: React.ReactNode; title: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`relative flex min-h-[104px] flex-col items-center justify-center gap-2 rounded-[18px] border-2 p-3 text-center text-[16px] font-semibold leading-tight transition duration-200 ease-tabyl active:scale-[.98] ${
        selected ? 'border-primary bg-primary-soft text-primary-ink shadow-soft' : 'border-line bg-surface text-text hover:border-primary/60'
      }`}
    >
      {selected && (
        <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-primary text-on-primary" aria-hidden="true">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
      <span className={selected ? 'text-primary' : 'text-muted'}>{icon}</span>
      {title}
    </button>
  );
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-1.5 rounded-[16px] bg-primary-soft p-1.5">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={`min-h-12 rounded-[12px] text-[16px] font-semibold transition ${value === o.v ? 'bg-surface text-primary-ink shadow-soft' : 'text-primary-ink/70'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Celebrate({ name }: { name: string }) {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="fixed inset-0 z-[900] grid place-items-center bg-bg/95 px-6 text-center backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      role="status"
      aria-live="assertive"
    >
      <div>
        <motion.div initial={reduce ? false : { scale: 0.7, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 14 }}>
          <OnboardTag className="mx-auto w-56" />
        </motion.div>
        <motion.h1 className="mt-4 text-[30px]" initial={reduce ? false : { y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 }}>
          {t('setup.celebrate')}
        </motion.h1>
        <motion.p className="mt-2 text-[17px] text-muted" initial={reduce ? false : { y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.25 }}>
          {name} · {t('setup.celebrateText')}
        </motion.p>
        <Sparkles className="mx-auto mt-5 size-7 text-warm" aria-hidden="true" />
      </div>
    </motion.div>
  );
}

function Wizard({ existing }: { existing: Child | null }) {
  const { t, i18n } = useTranslation();
  const backend = useBackend();
  const nav = useNavigate();
  const reduce = useReducedMotion();
  const editing = !!existing;
  const draftKey = 'tabyl:setup-draft';
  const [data, setData] = useState<ChildInput>(() => {
    if (existing) return fromChild(existing);
    try {
      return { ...EMPTY, ...(JSON.parse(localStorage.getItem(draftKey) ?? 'null') as Partial<ChildInput> | null) };
    } catch {
      return EMPTY;
    }
  });
  const [step, setStep] = useState(1);
  const [dir, setDir] = useState(1);
  const [childId, setChildId] = useState<string | null>(existing?.id ?? null);
  const [nameErr, setNameErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  // autosave draft (new profiles only)
  useEffect(() => {
    if (editing) return;
    const id = setTimeout(() => localStorage.setItem(draftKey, JSON.stringify(data)), 300);
    return () => clearTimeout(id);
  }, [data, editing]);

  const clips = useLive(() => (childId ? backend.listVoiceClips(childId) : Promise.resolve([])), [childId ? `child:${childId}` : null], [childId], 0);
  const set = <K extends keyof ChildInput>(k: K, v: ChildInput[K]) => setData((d) => ({ ...d, [k]: v }));

  const persist = async () => {
    const c = await backend.saveChild(data);
    setChildId(c.id);
    return c;
  };

  const go = async (n: number) => {
    if (n > step && step === 1 && !data.first_name.trim()) {
      setNameErr(true);
      document.getElementById('child-name')?.focus();
      return;
    }
    // the voice step needs a saved profile to attach clips to
    if (n === 5 && step === 4) {
      setBusy(true);
      try {
        await persist();
      } catch {
        toast(t('common.error'), 'error');
        return;
      } finally {
        setBusy(false);
      }
    }
    setDir(n > step ? 1 : -1);
    setStep(n);
    window.scrollTo({ top: 0 });
  };

  const finish = async () => {
    setBusy(true);
    try {
      await persist();
      localStorage.removeItem(draftKey);
      if (editing) {
        toast(t('common.saved'), 'success');
        nav('/app/profile');
        return;
      }
      setDone(true);
      setTimeout(() => nav('/app/tag', { replace: true }), reduce ? 600 : 1800);
    } catch {
      toast(t('common.error'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const name = data.first_name.trim() || '…';
  const suggestions = useMemo(
    () => [t('recorder.sugg1', { name }), t('recorder.sugg2', { name }), t('recorder.sugg3')],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [name, i18n.language],
  );
  const titles = [t('setup.s1Title'), t('setup.s2Title'), t('setup.s3Title'), t('setup.s4Title'), t('setup.s5Title')];

  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-30 bg-bg/90 pt-[var(--safe-top)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-xl items-center gap-2 px-4 max-[300px]:gap-0.5 max-[300px]:px-2">
          <button
            type="button"
            onClick={() => (step > 1 ? void go(step - 1) : nav(editing ? '/app/profile' : '/'))}
            aria-label={t('common.back')}
            className="-ml-2 grid size-12 place-items-center rounded-full text-primary-ink hover:bg-primary-soft"
          >
            <ChevronLeft className="size-6" aria-hidden="true" />
          </button>
          <p className="line-clamp-2 min-w-0 text-[15px] font-semibold leading-tight text-muted max-[300px]:sr-only">{editing ? t('setup.editTitle') : t('setup.title')}</p>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <LangSwitch />
            {editing && (
              <button type="button" onClick={() => nav('/app/profile')} aria-label={t('common.close')} className="grid size-12 place-items-center rounded-full text-primary-ink hover:bg-primary-soft">
                <X className="size-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        <div className="mx-auto max-w-xl px-4 pb-3">
          <div
            className="flex gap-1.5"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={TOTAL}
            aria-valuenow={step}
            aria-label={t('setup.progress', { n: step, total: TOTAL })}
          >
            {Array.from({ length: TOTAL }, (_, i) => (
              <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-primary-soft">
                <span className={`block h-full rounded-full bg-primary transition-[width] duration-500 ease-tabyl ${i < step ? 'w-full' : 'w-0'}`} />
              </span>
            ))}
          </div>
          <p className="mt-2 text-[12.5px] font-bold uppercase tracking-[0.08em] text-muted">{t('setup.progress', { n: step, total: TOTAL })}</p>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-xl px-4 pb-36">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.section
            key={step}
            custom={dir}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 * dir }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24 * dir }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            aria-labelledby="step-title"
            className="pt-2"
          >
            <h1 id="step-title" className="text-[28px] leading-tight">
              {titles[step - 1]}
            </h1>

            {step === 1 && (
              <div className="mt-5 space-y-6">
                <div className="flex items-center gap-4 rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft">
                  <ChildAvatar className="size-16 shrink-0" />
                  <Field
                    id="child-name"
                    className="flex-1"
                    label={t('setup.nameLabel')}
                    help={t('setup.nameHelp')}
                    placeholder={t('setup.namePh')}
                    value={data.first_name}
                    error={nameErr && !data.first_name.trim() ? t('setup.errName') : undefined}
                    onChange={(e) => {
                      set('first_name', e.target.value.replace(/\s+/g, ' ').slice(0, 30));
                      setNameErr(false);
                    }}
                    autoComplete="off"
                    data-testid="setup-name"
                  />
                </div>
                <div className="rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft">
                  <p className="mb-3 text-[17px] font-bold text-text" id="age-label">
                    {t('setup.ageLabel')}
                  </p>
                  <div className="flex items-center justify-between gap-3" role="group" aria-labelledby="age-label">
                    <button
                      type="button"
                      onClick={() => set('age', Math.max(2, data.age - 1))}
                      disabled={data.age <= 2}
                      aria-label={t('setup.ageDec')}
                      className="grid size-14 place-items-center rounded-full border-2 border-line text-primary-ink hover:border-primary disabled:opacity-40"
                    >
                      <Minus className="size-6" aria-hidden="true" />
                    </button>
                    <output className="text-center" aria-live="polite">
                      <span className="block text-[52px] font-extrabold leading-none tabular-nums text-primary-ink">{data.age}</span>
                      <span className="text-[15px] font-semibold text-muted">{t('common.age', { count: data.age }).replace(String(data.age), '').trim()}</span>
                    </output>
                    <button
                      type="button"
                      onClick={() => set('age', Math.min(17, data.age + 1))}
                      disabled={data.age >= 17}
                      aria-label={t('setup.ageInc')}
                      className="grid size-14 place-items-center rounded-full border-2 border-line text-primary-ink hover:border-primary disabled:opacity-40"
                    >
                      <Plus className="size-6" aria-hidden="true" />
                    </button>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={17}
                    value={data.age}
                    onChange={(e) => set('age', Number(e.target.value))}
                    aria-label={t('setup.ageLabel')}
                    className="mt-4 w-full accent-[var(--primary)]"
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="mt-5 space-y-6">
                <div>
                  <p className="mb-2.5 text-[17px] font-bold text-text" id="speaks-q">
                    {t('setup.speaksQ')}
                  </p>
                  <div role="radiogroup" aria-labelledby="speaks-q" className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        ['no', <MessageCircleOff key="i" className="size-7" aria-hidden="true" />],
                        ['few_words', <MessageCircle key="i" className="size-7" aria-hidden="true" />],
                        ['yes', <MessagesSquare key="i" className="size-7" aria-hidden="true" />],
                      ] as [Speaks, React.ReactNode][]
                    ).map(([v, icon]) => (
                      <OptionCard key={v} selected={data.speaks === v} onClick={() => set('speaks', v)} icon={icon} title={t(`setup.speaks_${v}`)} />
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2.5 flex items-center gap-2 text-[17px] font-bold text-text">
                    <Ear className="size-5 text-primary" aria-hidden="true" />
                    {t('setup.respondsQ')}
                  </p>
                  <Segmented<Responds>
                    label={t('setup.respondsQ')}
                    value={data.responds_to_name}
                    onChange={(v) => set('responds_to_name', v)}
                    options={[
                      { v: 'yes', label: t('common.yes') },
                      { v: 'no', label: t('common.no') },
                      { v: 'sometimes', label: t('common.sometimes') },
                    ]}
                  />
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="mt-5 space-y-7">
                <ChipSet label={t('setup.calmsLabel')} options={CALMS} value={data.calms} onChange={(v) => set('calms', v)} />
                <ChipSet label={t('setup.fearsLabel')} options={FEARS} value={data.fears} onChange={(v) => set('fears', v)} />
              </div>
            )}

            {step === 4 && (
              <div className="mt-3 space-y-6">
                <p className="rounded-[16px] bg-primary-soft px-4 py-3 text-[15px] leading-snug text-primary-ink">{t('setup.attractExplain')}</p>
                <ChipSet label={t('profile.attractions')} options={ATTRACTIONS} value={data.attractions} onChange={(v) => set('attractions', v)} />
                <TextArea
                  label={t('setup.notesLabelKk')}
                  help={t('setup.notesHelp')}
                  value={data.notes_for_finder_kk}
                  onChange={(e) => set('notes_for_finder_kk', e.target.value)}
                  rows={3}
                  maxLength={280}
                  data-testid="notes-kk"
                />
                <TextArea
                  label={t('setup.notesLabelRu')}
                  help={t('setup.notesHelpRu')}
                  value={data.notes_for_finder_ru}
                  onChange={(e) => set('notes_for_finder_ru', e.target.value)}
                  rows={3}
                  maxLength={280}
                  data-testid="notes-ru"
                />
              </div>
            )}

            {step === 5 && childId && (
              <div className="mt-3 space-y-5">
                <p className="text-[16px] text-muted">{t('setup.s5Text')}</p>
                {(clips.data?.length ?? 0) > 0 && (
                  <div className="space-y-2">
                    <VoicePlayer clips={(clips.data ?? []).map((c) => ({ id: c.id, label: c.label, url: c.url ?? '', duration_s: c.duration_s, placeholder: c.placeholder }))} size="lg" />
                    <ul className="flex flex-wrap gap-2">
                      {(clips.data ?? []).map((c, i) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => void backend.deleteVoiceClip(c.id)}
                            aria-label={t('profile.deleteClip', { label: c.label })}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-3 text-[13.5px] font-medium text-muted hover:border-alarm hover:text-alarm"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                            {t('common.delete')} · {i + 1}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {(clips.data?.length ?? 0) < 3 ? (
                  <Recorder suggestions={suggestions} onSave={async (b, label, d) => void (await backend.addVoiceClip(childId, b, label, d))} />
                ) : null}
                {(clips.data?.length ?? 0) === 0 && (
                  <p className="flex items-start gap-2 text-[14px] leading-snug text-muted">
                    <Mic className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    {t('setup.skipWarn')}
                  </p>
                )}
              </div>
            )}

            <p className="mt-8 flex items-start gap-2 text-[13.5px] leading-snug text-muted">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              {t('setup.privacyNote')}
            </p>
          </motion.section>
        </AnimatePresence>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-bg/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-xl gap-2.5 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3">
          {step > 1 && (
            <Button variant="outline" block={false} className="w-[34%]" onClick={() => void go(step - 1)}>
              {t('common.back')}
            </Button>
          )}
          {step < TOTAL ? (
            <Button className="flex-1" onClick={() => void go(step + 1)} loading={busy} data-testid="setup-next">
              {t('common.next')}
            </Button>
          ) : (
            <Button className="flex-1" onClick={finish} loading={busy} data-testid="setup-finish">
              {editing ? t('common.save') : t('setup.finish')}
            </Button>
          )}
        </div>
      </div>
      <AnimatePresence>{done && <Celebrate name={data.first_name} />}</AnimatePresence>
    </div>
  );
}

function Loader() {
  const backend = useBackend();
  const q = useLive(() => backend.getMyChild(), ['auth'], [], 0);
  if (q.loading && q.data === undefined) return <PageSkeleton />;
  return <Wizard existing={q.data ?? null} />;
}

/** #/setup — 5 steps with autosaved draft. Never asks for diagnosis, surname, address, school or photo. */
export default function SetupWizard() {
  return (
    <RequireSession>
      <Loader />
    </RequireSession>
  );
}
