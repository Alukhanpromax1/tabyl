import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Link2, Search, Share2, UserPlus, Users } from 'lucide-react';
import type { Helper } from '../../lib/backend/types';
import { useBackend } from '../../lib/backend';
import { Button } from '../../components/Button';
import { EmptyHelpers } from '../../illustrations';
import { helperUrl, shareOrCopy, copyText } from '../../lib/share';
import { toast } from '../../components/Toast';
import { SECTOR_COUNT } from '../../lib/geo';

const STATUS_STYLE: Record<Helper['status'], string> = {
  invited: 'bg-primary-soft text-muted',
  searching: 'bg-warm/20 text-primary-ink',
  checked: 'bg-primary text-on-primary',
};

function StatusIcon({ status }: { status: Helper['status'] }) {
  if (status === 'checked') return <CheckCircle2 className="size-3.5" aria-hidden="true" />;
  if (status === 'searching') return <Search className="size-3.5" aria-hidden="true" />;
  return <Link2 className="size-3.5" aria-hidden="true" />;
}

type Props = { incidentId: string; helpers: Helper[]; priority: number[]; onHighlight: (sector: number | null) => void; highlighted: number | null };

export function HelpersSection({ incidentId, helpers, priority, onHighlight, highlighted }: Props) {
  const { t } = useTranslation();
  const backend = useBackend();
  const [busy, setBusy] = useState(false);

  const share = async (h: Helper) => {
    const r = await shareOrCopy({
      title: t('lost.shareTitle'),
      text: t('lost.shareText', { n: h.sector_index + 1 }),
      url: helperUrl(h.link_token),
    });
    if (r === 'copied') toast(t('lost.linkCopied'), 'success');
  };

  const invite = async () => {
    setBusy(true);
    try {
      const h = await backend.inviteHelper(incidentId, priority);
      onHighlight(h.sector_index);
      await share(h);
    } catch {
      toast(t('common.error'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const joined = helpers.filter((h) => h.status !== 'invited').length;
  const checked = helpers.filter((h) => h.status === 'checked').length;
  const free = SECTOR_COUNT - new Set(helpers.map((h) => h.sector_index)).size;

  return (
    <section id="s-helpers" aria-labelledby="h-helpers" className="scroll-mt-28 rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft sm:p-5">
      <header className="mb-3 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-primary-soft text-primary" aria-hidden="true">
          <Users className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="h-helpers" className="text-[19px] leading-tight">
            {t('lost.helpers')}
            {helpers.length > 0 && <span className="ml-2 text-[15px] font-semibold text-muted">{helpers.length}</span>}
          </h2>
          <p className="mt-0.5 text-[14px] text-muted" aria-live="polite">
            {helpers.length ? t('lost.helpersStat', { joined, checked }) : t('lost.inviteHint')}
          </p>
        </div>
      </header>

      {helpers.length === 0 ? (
        <div className="flex flex-col items-center px-2 pb-2 text-center">
          <EmptyHelpers className="w-48" />
          <p className="mt-1 max-w-xs text-[15px] text-muted">{t('lost.helpersEmpty')}</p>
        </div>
      ) : (
        <ul className="mb-3 divide-y divide-line/70 overflow-hidden rounded-[16px] border border-line/70" data-testid="helpers-list">
          {helpers.map((h) => (
            <li key={h.id} className={`flex items-center gap-3 px-3.5 py-3 transition ${highlighted === h.sector_index ? 'bg-warm/10' : 'bg-surface'}`}>
              <button
                type="button"
                onClick={() => onHighlight(highlighted === h.sector_index ? null : h.sector_index)}
                aria-pressed={highlighted === h.sector_index}
                aria-label={t('lost.sector', { n: h.sector_index + 1 })}
                className="grid size-11 shrink-0 place-items-center rounded-[12px] border-2 border-line bg-bg text-[17px] font-extrabold text-primary-ink hover:border-warm"
              >
                {h.sector_index + 1}
              </button>
              <div className="min-w-0 flex-1">
                <p className={`truncate text-[16px] font-semibold ${h.name ? 'text-text' : 'text-muted'}`}>{h.name || t('lost.helperUnnamed')}</p>
                <span className={`mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12.5px] font-bold ${STATUS_STYLE[h.status]}`} data-testid={`helper-status-${h.status}`}>
                  <StatusIcon status={h.status} />
                  {t(`lost.helper_${h.status}`)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void share(h)}
                className="grid size-11 shrink-0 place-items-center rounded-full text-primary hover:bg-primary-soft"
                aria-label={`${t('lost.share')}: ${t('lost.sector', { n: h.sector_index + 1 })}`}
              >
                <Share2 className="size-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={async () => toast((await copyText(helperUrl(h.link_token))) ? t('lost.linkCopied') : t('common.error'), 'success')}
                className="hidden size-11 shrink-0 place-items-center rounded-full text-primary hover:bg-primary-soft min-[420px]:grid"
                aria-label={`${t('lost.copyLink')}: ${t('lost.sector', { n: h.sector_index + 1 })}`}
                data-testid="copy-helper-link"
                data-link={helperUrl(h.link_token)}
              >
                <Link2 className="size-5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Button onClick={invite} loading={busy} icon={<UserPlus className="size-5" aria-hidden="true" />} data-testid="invite-helper">
        {t('lost.invite')}
      </Button>
      {helpers.length > 0 && free > 0 && <p className="mt-2 text-center text-[13.5px] text-muted">{t('lost.sectorsLeft', { n: free })}</p>}
    </section>
  );
}
