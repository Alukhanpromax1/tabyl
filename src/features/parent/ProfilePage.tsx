import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BellRing, ChevronRight, Database, FileText, LogOut, Mic, Moon, Pencil, ShieldCheck, Trash2 } from 'lucide-react';
import { useBackend } from '../../lib/backend';
import { useLive } from '../../lib/backend/hooks';
import { useParent } from './ParentLayout';
import { TopBar } from '../../components/TopBar';
import { Page } from '../../components/Page';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/Button';
import { VoicePlayer } from '../../components/VoicePlayer';
import { Recorder } from '../../components/Recorder';
import { ChildAvatar } from '../../illustrations';
import { asT, chipLabel } from '../../lib/police';
import { setLang } from '../../lib/i18n';
import { useTheme } from '../../lib/theme';
import { toast } from '../../components/Toast';
import { noteFor } from '../../lib/notes';

function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft sm:p-5" aria-label={title}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="text-[18px]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="py-2.5">
      <dt className="text-[12.5px] font-bold uppercase tracking-[0.06em] text-muted">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

function Tags({ items }: { items: string[] }) {
  const { t } = useTranslation();
  const tt = asT(t);
  if (!items.length) return <span className="text-[15px] text-muted">—</span>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((x) => (
        <li key={x} className="rounded-full bg-primary-soft px-3 py-1 text-[14px] font-medium text-primary-ink">
          {chipLabel(tt, x)}
        </li>
      ))}
    </ul>
  );
}

function Switch({ checked, onChange, label, icon }: { checked: boolean; onChange: (v: boolean) => void; label: string; icon: React.ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-14 w-full items-center gap-3 rounded-[14px] px-1 text-left text-[16px] font-semibold text-text"
    >
      <span className="text-primary">{icon}</span>
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{label}</span>
      <span className={`relative h-7 w-12 rounded-full transition-colors duration-200 ${checked ? 'bg-primary' : 'bg-line'}`} aria-hidden="true">
        <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow-soft transition-transform duration-200 ease-tabyl ${checked ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
      </span>
    </button>
  );
}

export default function ProfilePage() {
  const { t, i18n } = useTranslation();
  const backend = useBackend();
  const nav = useNavigate();
  const { child, session } = useParent();
  const clips = useLive(() => backend.listVoiceClips(child.id), [`child:${child.id}`], [child.id], 0);
  const theme = useTheme();
  const [rec, setRec] = useState(false);
  const [del, setDel] = useState(false);
  const [busy, setBusy] = useState(false);
  const name = child.first_name;

  const testNotif = async () => {
    if (!('Notification' in window)) return toast(t('profile.notifDenied'), 'error');
    const p = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (p !== 'granted') return toast(t('profile.notifDenied'), 'error');
    try {
      new Notification('Tabyl', { body: t('profile.notifTestBody'), icon: 'icons/icon-192.png' });
    } catch {
      const reg = await navigator.serviceWorker?.getRegistration();
      await reg?.showNotification('Tabyl', { body: t('profile.notifTestBody'), icon: 'icons/icon-192.png' });
    }
    toast(t('profile.notifOk'), 'success');
  };

  const deleteAll = async () => {
    setBusy(true);
    try {
      await backend.deleteAllData();
      toast(t('profile.deleted'), 'success');
      nav('/', { replace: true });
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await backend.signOut();
    nav('/', { replace: true });
  };

  return (
    <>
      <TopBar title={t('profile.title')} />
      <Page className="space-y-4 pb-28 pt-1">
        {/* child */}
        <section className="relative overflow-hidden rounded-[24px] border border-line/70 bg-surface p-5 shadow-soft">
          <div className="flex items-center gap-4">
            <ChildAvatar className="size-16 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-bold uppercase tracking-[0.08em] text-muted">{t('profile.child')}</p>
              <h2 className="mt-0.5 text-[24px] leading-tight">{t('lost.searchingFor', { name, age: t('common.age', { count: child.age }) })}</h2>
            </div>
            <Link
              to="/setup"
              aria-label={t('profile.edit')}
              className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-ink hover:brightness-[.97]"
              data-testid="edit-child"
            >
              <Pencil className="size-5" aria-hidden="true" />
            </Link>
          </div>
          <dl className="mt-3 divide-y divide-line/70">
            <Row label={t('profile.speech')}>
              <span className="text-[15.5px] text-text">
                {t(`lost.policeSpeech_${child.speaks}`)}, {t(`lost.policeResp_${child.responds_to_name}`)}
              </span>
            </Row>
            <Row label={t('profile.calms')}>
              <Tags items={child.calms} />
            </Row>
            <Row label={t('profile.fears')}>
              <Tags items={child.fears} />
            </Row>
            <Row label={t('profile.attractions')}>
              <Tags items={child.attractions} />
            </Row>
            {noteFor(child, i18n.language) && (
              <Row label={t('profile.notes')}>
                <p className="whitespace-pre-line text-[15px] leading-snug text-text">{noteFor(child, i18n.language)}</p>
              </Row>
            )}
          </dl>
        </section>

        {/* voice */}
        <Section
          title={t('profile.voice')}
          action={
            (clips.data?.length ?? 0) < 3 && (
              <button type="button" onClick={() => setRec(true)} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[15px] font-semibold text-primary hover:bg-primary-soft">
                <Mic className="size-4" aria-hidden="true" />
                {t('profile.addClip')}
              </button>
            )
          }
        >
          {(clips.data?.length ?? 0) === 0 ? (
            <p className="text-[15px] text-muted">{t('profile.voiceEmpty')}</p>
          ) : (
            <>
              <VoicePlayer clips={(clips.data ?? []).map((c) => ({ id: c.id, label: c.label, url: c.url ?? '', duration_s: c.duration_s, placeholder: c.placeholder }))} size="lg" />
              {clips.data?.some((c) => c.placeholder) && <p className="mt-2 text-[13.5px] text-muted">{t('recorder.placeholderNote')}</p>}
              <ul className="mt-3 flex flex-wrap gap-2">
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
            </>
          )}
        </Section>

        {/* settings */}
        <Section title={t('profile.settings')}>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <span className="text-[16px] font-semibold text-text">{t('common.language')}</span>
            <div role="radiogroup" aria-label={t('common.language')} className="flex rounded-full bg-primary-soft p-1 max-[300px]:w-full">
              {(['kk', 'ru'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={i18n.language === l}
                  onClick={() => setLang(l)}
                  className={`min-h-10 rounded-full px-4 text-[14.5px] font-semibold transition max-[300px]:flex-1 max-[300px]:px-1 ${i18n.language === l ? 'bg-surface text-primary-ink shadow-soft' : 'text-primary-ink/80'}`}
                >
                  {l === 'kk' ? t('common.langKkFull') : t('common.langRuFull')}
                </button>
              ))}
            </div>
          </div>
          <div className="divide-y divide-line/70 border-t border-line/70">
            <Switch checked={theme.theme === 'dark'} onChange={(v) => theme.set(v ? 'dark' : 'light')} label={t('profile.darkMode')} icon={<Moon className="size-5" aria-hidden="true" />} />
            <button type="button" onClick={testNotif} className="flex min-h-14 w-full items-center gap-3 px-1 text-left text-[16px] font-semibold text-text">
              <BellRing className="size-5 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{t('profile.notifTest')}</span>
              <ChevronRight className="size-5 text-muted" aria-hidden="true" />
            </button>
          </div>
        </Section>

        {/* links + account */}
        <Section title={t('profile.account')}>
          <dl className="mb-2 space-y-1 text-[15px]">
            <div className="flex flex-wrap justify-between gap-x-3">
              <dt className="text-muted">{t('profile.email')}</dt>
              <dd className="min-w-0 truncate font-medium text-text">{session.email}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-x-3">
              <dt className="text-muted">{t('profile.mode')}</dt>
              <dd className="inline-flex items-center gap-1.5 font-medium text-text">
                <Database className="size-4 text-primary" aria-hidden="true" />
                {backend.mode === 'supabase' ? t('demo.mode_supabase') : t('demo.mode_local')}
              </dd>
            </div>
          </dl>
          <div className="divide-y divide-line/70 border-t border-line/70">
            <Link to="/privacy" className="flex min-h-14 items-center gap-3 px-1 text-[16px] font-semibold text-text">
              <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{t('profile.privacy')}</span>
              <ChevronRight className="size-5 text-muted" aria-hidden="true" />
            </Link>
            <Link to="/about" className="flex min-h-14 items-center gap-3 px-1 text-[16px] font-semibold text-text">
              <FileText className="size-5 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{t('profile.about')}</span>
              <ChevronRight className="size-5 text-muted" aria-hidden="true" />
            </Link>
            <button type="button" onClick={logout} className="flex min-h-14 w-full items-center gap-3 px-1 text-left text-[16px] font-semibold text-text">
              <LogOut className="size-5 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{t('auth.logout')}</span>
            </button>
          </div>
        </Section>

        <Button variant="alarmOutline" className="!text-[19px]" onClick={() => setDel(true)} icon={<Trash2 className="size-5" aria-hidden="true" />} data-testid="delete-all">
          {t('profile.deleteAll')}
        </Button>
      </Page>

      <Sheet open={rec} onClose={() => setRec(false)} title={t('profile.addClip')}>
        <Recorder
          suggestions={[t('recorder.sugg1', { name }), t('recorder.sugg2', { name }), t('recorder.sugg3')]}
          onSave={async (b, label, d) => {
            await backend.addVoiceClip(child.id, b, label, d);
            setRec(false);
            toast(t('common.saved'), 'success');
          }}
        />
      </Sheet>
      <Sheet open={del} onClose={() => setDel(false)} title={t('profile.deleteTitle')} tone="alarm">
        <p className="mb-5 text-[16px] leading-relaxed">{t('profile.deleteText')}</p>
        <Button variant="alarm" onClick={deleteAll} loading={busy} data-autofocus>
          {t('profile.deleteBtn')}
        </Button>
      </Sheet>
    </>
  );
}
