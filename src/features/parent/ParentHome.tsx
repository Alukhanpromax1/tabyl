import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BellRing, ChevronRight, Radar, ScanLine, ShieldCheck } from 'lucide-react';
import { useBackend } from '../../lib/backend';
import { useLive } from '../../lib/backend/hooks';
import { useParent } from './ParentLayout';
import { TopBar } from '../../components/TopBar';
import { Page } from '../../components/Page';
import { ChildAvatar } from '../../illustrations';
import { StatusChip } from '../../components/Chip';
import { HoldButton } from '../../components/HoldButton';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/Button';
import { distLabel, whenLabel } from '../../lib/format';
import { distanceM, type LatLng } from '../../lib/geo';
import { parentPosition, useDemo } from '../../lib/demoSettings';
import { kkAccusative } from '../../lib/i18n/kazakh';
import { toast } from '../../components/Toast';

export default function ParentHome() {
  const { t, i18n } = useTranslation();
  const backend = useBackend();
  const nav = useNavigate();
  const { child, active } = useParent();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState<LatLng | null>(null);
  const sim = useDemo((s) => s.simulateParent);
  useEffect(() => {
    void parentPosition().then(setMe);
  }, [sim]);

  const scans = useLive(() => backend.listScans(child.id), [`child:${child.id}`], [child.id]);
  const last = scans.data?.[0];

  const contact = active?.status === 'finder_contact' ? active : null;
  const lost = active?.status === 'lost' ? active : null;
  const finderPos = contact?.finder_lat != null ? { lat: contact.finder_lat, lng: contact.finder_lng! } : null;
  const place = finderPos && me ? distLabel(t, distanceM(me, finderPos)) : contact?.finder_place_text || '—';

  const lastLine = last
    ? t('parent.lastScan', {
        when:
          whenLabel(t, last.created_at) +
          (last.lat != null && me ? ` · ${distLabel(t, distanceM(me, { lat: last.lat, lng: last.lng! }))}` : ''),
      })
    : t('parent.lastScanNone');

  const startLost = async () => {
    setBusy(true);
    try {
      const inc = await backend.startLost(child.id);
      setConfirm(false);
      nav(`/app/incident/${inc.id}`);
    } catch {
      toast(t('common.error'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const alertTitle = i18n.language === 'kk' ? t('parent.alertTitle', { nameAcc: kkAccusative(child.first_name) }) : t('parent.alertTitle', { name: child.first_name });

  return (
    <>
      <TopBar logo="full" logoTo="/app" />
      <Page className="flex min-h-[calc(100dvh-64px-64px-40px)] flex-col gap-4 pt-2">
        {/* 2. child card — turns into the incoming alert */}
        {contact ? (
          <section role="alert" className="rounded-[20px] border-2 border-alarm bg-surface p-5 shadow-lift" data-testid="incoming-alert">
            <div className="flex items-center gap-4">
              <span className="relative">
                <ChildAvatar className="size-16" />
                <span className="absolute -right-1 -top-1 grid size-7 place-items-center rounded-full bg-alarm text-on-alarm">
                  <BellRing className="size-4" aria-hidden="true" />
                </span>
              </span>
              <div className="min-w-0">
                <StatusChip tone="alarm">{t('parent.statusContact')}</StatusChip>
                <h1 className="mt-1.5 text-[22px] leading-tight">{alertTitle}</h1>
                <p className="mt-0.5 text-[16px] text-muted">{t('parent.alertPlace', { place })}</p>
              </div>
            </div>
            <Button variant="alarm" className="mt-4" onClick={() => nav(`/app/incident/${contact.id}`)} iconRight={<ChevronRight className="size-5" aria-hidden="true" />}>
              {t('parent.alertOpen')}
            </Button>
          </section>
        ) : (
          <section className="flex items-center gap-4 rounded-[20px] bg-surface p-5 shadow-soft" aria-label={t('profile.child')}>
            <ChildAvatar className="size-16 shrink-0 max-[300px]:hidden" />
            <div className="min-w-0 flex-1">
              <h1 className="text-[24px] leading-tight" data-testid="child-name">
                {child.first_name}, {child.age}
              </h1>
              <div className="mt-1.5">
                {lost ? (
                  <StatusChip tone="alarm" icon={<Radar className="size-4" aria-hidden="true" />}>
                    {t('parent.statusLost')}
                  </StatusChip>
                ) : (
                  <StatusChip tone="safe" icon={<ShieldCheck className="size-4" aria-hidden="true" />}>
                    <span data-testid="status-safe">{t('parent.statusSafe')}</span>
                  </StatusChip>
                )}
              </div>
            </div>
          </section>
        )}

        {/* 3. last scan line */}
        <Link
          to="/app/history"
          className="flex min-h-14 items-center gap-3 rounded-[16px] border border-line bg-surface px-4 text-[16px] text-text transition hover:border-primary"
        >
          <ScanLine className="size-5 shrink-0 text-primary" aria-hidden="true" />
          <span className="flex-1">{lastLine}</span>
          <ChevronRight className="size-5 text-muted" aria-hidden="true" />
        </Link>

        {/* 4. the very large red button — visual centre */}
        <div className="flex flex-1 items-center justify-center py-6">
          {lost ? (
            <Button variant="alarm" size="xl" onClick={() => nav(`/app/incident/${lost.id}`)} iconRight={<ChevronRight className="size-6" aria-hidden="true" />}>
              {t('parent.activeLostOpen')}
            </Button>
          ) : (
            <HoldButton
              label={t('parent.lostButton')}
              hint={t('parent.lostHold')}
              ariaLabel={t('parent.lostHoldAria')}
              onConfirm={() => setConfirm(true)}
            />
          )}
        </div>
      </Page>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title={t('parent.lostConfirmTitle')} tone="alarm">
        <p className="mb-5 text-[17px] text-text">{t('parent.lostConfirmText')}</p>
        <div className="space-y-2.5">
          <Button variant="alarm" size="xl" onClick={startLost} loading={busy} data-autofocus data-testid="confirm-lost">
            {t('parent.lostConfirmBtn')}
          </Button>
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
