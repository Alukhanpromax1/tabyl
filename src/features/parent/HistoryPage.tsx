import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, ChevronRight, MapPin, ScanLine, Search, Smartphone, Trash2 } from 'lucide-react';
import { useBackend } from '../../lib/backend';
import { useLive } from '../../lib/backend/hooks';
import type { Incident, Scan } from '../../lib/backend/types';
import { useParent } from './ParentLayout';
import { TopBar } from '../../components/TopBar';
import { Page, Skeleton } from '../../components/Page';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/Button';
import { EmptyHistory } from '../../illustrations';
import { clock, distLabel } from '../../lib/format';
import { distanceM, type LatLng } from '../../lib/geo';
import { parentPosition } from '../../lib/demoSettings';
import { toast } from '../../components/Toast';

type Item = { kind: 'scan'; at: string; scan: Scan } | { kind: 'incident'; at: string; inc: Incident };

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function useDayLabel() {
  const { t, i18n } = useTranslation();
  return (iso: string) => {
    const d = new Date(iso);
    const today = new Date();
    const y = new Date(Date.now() - 86400000);
    if (dayKey(iso) === dayKey(today.toISOString())) return t('history.today');
    if (dayKey(iso) === dayKey(y.toISOString())) return t('history.yesterday');
    return d.toLocaleDateString(i18n.language === 'ru' ? 'ru-RU' : 'kk-KZ', { day: 'numeric', month: 'long' });
  };
}

function ScanRow({ scan, me }: { scan: Scan; me: LatLng | null }) {
  const { t } = useTranslation();
  const has = scan.lat != null && scan.lng != null;
  return (
    <div className="flex gap-3.5">
      <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-primary-soft text-primary" aria-hidden="true">
        <ScanLine className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-2">
          <span className="text-[16px] font-semibold text-text">{t('history.scanItem')}</span>
          <time dateTime={scan.created_at} className="shrink-0 font-mono text-[14px] font-semibold tabular-nums text-muted">
            {clock(scan.created_at)}
          </time>
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[14.5px] text-muted">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          {has ? (
            <a
              href={`https://www.openstreetmap.org/?mlat=${scan.lat}&mlon=${scan.lng}#map=17/${scan.lat}/${scan.lng}`}
              target="_blank"
              rel="noreferrer"
              className="truncate underline decoration-line underline-offset-2 hover:text-primary"
            >
              {me ? t('history.distAway', { dist: distLabel(t, distanceM(me, { lat: scan.lat!, lng: scan.lng! })) }) : `${scan.lat!.toFixed(3)}, ${scan.lng!.toFixed(3)}`}
              {scan.accuracy_m ? ` · ±${scan.accuracy_m} м` : ''}
            </a>
          ) : (
            t('history.placeUnknown')
          )}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[13.5px] text-muted">
          <Smartphone className="size-3.5 shrink-0" aria-hidden="true" />
          {t('history.device', { device: scan.user_agent_short || '—' })}
        </p>
      </div>
    </div>
  );
}

function IncidentRow({ inc }: { inc: Incident }) {
  const { t } = useTranslation();
  const active = inc.status !== 'closed';
  const kind = inc.lost_at ? 'lost' : 'finder_contact';
  const min = inc.summary?.duration_min ?? (inc.closed_at ? Math.max(1, Math.round((Date.parse(inc.closed_at) - Date.parse(inc.started_at)) / 60000)) : null);
  return (
    <Link to={`/app/incident/${inc.id}`} className="group flex gap-3.5 rounded-[16px] -m-2 p-2 hover:bg-primary-soft/60">
      <span
        className={`grid size-11 shrink-0 place-items-center rounded-[14px] ${active ? 'bg-alarm/10 text-alarm' : 'bg-primary text-on-primary'}`}
        aria-hidden="true"
      >
        {active ? <Search className="size-5" /> : <CheckCircle2 className="size-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-2">
          <span className="text-[16px] font-semibold text-text">{t(`history.kind_${kind}`)}</span>
          <time dateTime={inc.started_at} className="shrink-0 font-mono text-[14px] font-semibold tabular-nums text-muted">
            {clock(inc.started_at)}
          </time>
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-muted">
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[12.5px] font-bold ${active ? 'bg-alarm/10 text-alarm' : 'bg-primary-soft text-primary-ink'}`}
          >
            {active ? t('history.status_active') : t('history.status_found')}
          </span>
          {min != null && <span>{t('history.duration', { min })}</span>}
          {inc.summary && <span>· {t('history.summary', { scans: inc.summary.scans, helpers: inc.summary.helpers })}</span>}
        </p>
      </div>
      <ChevronRight className="mt-3 size-5 shrink-0 text-muted transition group-hover:translate-x-0.5" aria-hidden="true" />
    </Link>
  );
}

export default function HistoryPage() {
  const { t } = useTranslation();
  const backend = useBackend();
  const { child } = useParent();
  const dayLabel = useDayLabel();
  const scans = useLive(() => backend.listScans(child.id), [`child:${child.id}`], [child.id]);
  const incidents = useLive(() => backend.listIncidents(child.id), [`child:${child.id}`], [child.id]);
  const [filter, setFilter] = useState<'all' | 'scans' | 'incidents'>('all');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState<LatLng | null>(null);
  useEffect(() => {
    void parentPosition().then(setMe);
  }, []);

  const items = useMemo(() => {
    const out: Item[] = [];
    if (filter !== 'incidents') for (const s of scans.data ?? []) out.push({ kind: 'scan', at: s.created_at, scan: s });
    if (filter !== 'scans') for (const i of incidents.data ?? []) out.push({ kind: 'incident', at: i.started_at, inc: i });
    return out.sort((a, b) => b.at.localeCompare(a.at));
  }, [scans.data, incidents.data, filter]);

  const groups = useMemo(() => {
    const g: { key: string; label: string; items: Item[] }[] = [];
    for (const it of items) {
      const k = dayKey(it.at);
      const last = g[g.length - 1];
      if (last?.key === k) last.items.push(it);
      else g.push({ key: k, label: dayLabel(it.at), items: [it] });
    }
    return g;
  }, [items, dayLabel]);

  const loading = scans.data === undefined || incidents.data === undefined;
  const empty = !loading && (scans.data?.length ?? 0) + (incidents.data?.length ?? 0) === 0;

  const clear = async () => {
    setBusy(true);
    try {
      await backend.clearHistory(child.id);
      setConfirm(false);
      toast(t('history.cleared'), 'success');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TopBar title={t('history.title')} />
      <Page className="pb-28 pt-1">
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-12 w-full rounded-full" />
            <Skeleton className="h-24 w-full rounded-[20px]" />
            <Skeleton className="h-24 w-full rounded-[20px]" />
          </div>
        ) : empty ? (
          <div className="flex flex-col items-center pt-6 text-center">
            <EmptyHistory className="w-60" />
            <h2 className="mt-4 text-[22px]">{t('history.empty')}</h2>
            <p className="mt-1.5 max-w-xs text-[16px] text-muted">{t('history.emptyText')}</p>
          </div>
        ) : (
          <>
            <div role="tablist" aria-label={t('history.title')} className="mb-5 flex gap-1 overflow-x-auto rounded-[16px] bg-primary-soft p-1.5 [scrollbar-width:none]">
              {(
                [
                  ['all', t('history.all'), (scans.data?.length ?? 0) + (incidents.data?.length ?? 0)],
                  ['scans', t('history.scans'), scans.data?.length ?? 0],
                  ['incidents', t('history.incidents'), incidents.data?.length ?? 0],
                ] as const
              ).map(([v, label, n]) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={filter === v}
                  onClick={() => setFilter(v)}
                  className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] px-3 text-[14.5px] font-semibold transition ${filter === v ? 'bg-surface text-primary-ink shadow-soft' : 'text-primary-ink/80'}`}
                >
                  {label}
                  <span className="rounded-full bg-primary/10 px-1.5 text-[12px] font-bold tabular-nums">{n}</span>
                </button>
              ))}
            </div>

            <div className="space-y-6">
              {groups.map((g) => (
                <section key={g.key} aria-label={g.label}>
                  <h2 className="mb-2.5 px-1 text-[13px] font-bold uppercase tracking-[0.08em] text-muted">{g.label}</h2>
                  <ol className="divide-y divide-line/70 rounded-[20px] border border-line/70 bg-surface px-4 shadow-soft">
                    {g.items.map((it) => (
                      <li key={it.kind === 'scan' ? it.scan.id : it.inc.id} className="py-4">
                        {it.kind === 'scan' ? <ScanRow scan={it.scan} me={me} /> : <IncidentRow inc={it.inc} />}
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>

            <Button variant="ghost" className="mt-8 !text-alarm" onClick={() => setConfirm(true)} icon={<Trash2 className="size-5" aria-hidden="true" />}>
              {t('history.clear')}
            </Button>
          </>
        )}
      </Page>
      <Sheet open={confirm} onClose={() => setConfirm(false)} title={t('history.clearTitle')} tone="alarm">
        <p className="mb-5 text-[16px] leading-relaxed">{t('history.clearText')}</p>
        <Button variant="alarm" onClick={clear} loading={busy} data-autofocus>
          {t('history.clear')}
        </Button>
      </Sheet>
    </>
  );
}
