import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, ExternalLink, Printer, RefreshCw, ShieldCheck } from 'lucide-react';
import { useBackend } from '../../lib/backend';
import { useLive } from '../../lib/backend/hooks';
import { useParent } from './ParentLayout';
import { TopBar } from '../../components/TopBar';
import { Page, Skeleton } from '../../components/Page';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/Button';
import { LogoMark } from '../../components/Logo';
import { OnboardTag } from '../../illustrations';
import { finderUrl } from '../../lib/share';
import { downloadBlob, qrDataUrl, tagPng } from '../../lib/qr';
import { toast } from '../../components/Toast';

type Design = 'label' | 'sticker' | 'band';
const DESIGNS: Design[] = ['label', 'sticker', 'band'];

/** Printed tag faces. Real QR image + text; sizes are physical (cm) for print. */
function TagFace({ design, qr, name, kk, ru }: { design: Design; qr: string; name: string; kk: string; ru: string }) {
  if (design === 'sticker')
    return (
      <div className="tag-face tag-sticker">
        <div className="tag-brand">
          <LogoMark size={11} />
          <span>tabyl</span>
        </div>
        <img src={qr} alt="" />
        <p className="tag-name">{name}</p>
      </div>
    );
  if (design === 'band')
    return (
      <div className="tag-face tag-band">
        <img src={qr} alt="" />
        <div>
          <p className="tag-kk">{kk}</p>
          <p className="tag-ru">{ru}</p>
        </div>
        <div className="tag-brand">
          <LogoMark size={12} />
          <span>{name}</span>
        </div>
      </div>
    );
  return (
    <div className="tag-face tag-label">
      <img src={qr} alt="" />
      <div className="tag-label-text">
        <div className="tag-brand">
          <LogoMark size={11} />
          <span>tabyl</span>
        </div>
        <p className="tag-name">{name}</p>
        <p className="tag-kk">{kk}</p>
        <p className="tag-ru">{ru}</p>
      </div>
    </div>
  );
}

export default function TagPage() {
  const { t, i18n } = useTranslation();
  const backend = useBackend();
  const { child } = useParent();
  const tag = useLive(() => backend.getActiveTag(child.id), [`child:${child.id}`], [child.id], 0);
  const token = tag.data?.public_token;
  const url = token ? finderUrl(token) : '';
  const [qr, setQr] = useState<string | null>(null);
  const [design, setDesign] = useState<Design>(() => (localStorage.getItem('tabyl:tag-design') as Design) || 'label');
  const [rotateOpen, setRotateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const kk = i18n.getFixedT('kk')('tag.printText');
  const ru = i18n.getFixedT('ru')('tag.printText');

  useEffect(() => {
    if (!url) return;
    let alive = true;
    void qrDataUrl(url, 720).then((d) => alive && setQr(d));
    return () => {
      alive = false;
    };
  }, [url]);

  useEffect(() => localStorage.setItem('tabyl:tag-design', design), [design]);

  const download = async () => {
    if (!url) return;
    downloadBlob(await tagPng(url, child.first_name, [kk, ru]), `tabyl-${child.first_name}.png`);
  };

  const rotate = async () => {
    setBusy(true);
    try {
      await backend.rotateTag(child.id);
      setRotateOpen(false);
      toast(t('tag.rotated'), 'success');
    } catch {
      toast(t('common.error'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const actions = [
    { key: 'download', icon: Download, label: t('tag.download'), onClick: download },
    { key: 'print', icon: Printer, label: t('tag.print'), onClick: () => window.print() },
    { key: 'rotate', icon: RefreshCw, label: t('tag.rotate'), onClick: () => setRotateOpen(true) },
  ];

  return (
    <>
      <div className="no-print">
        <TopBar title={t('tag.title')} />
      </div>
      <Page className="no-print space-y-5 pb-28 pt-2">
        {/* QR hero — white in both themes so it always scans */}
        <section className="relative overflow-hidden rounded-[28px] bg-white px-6 pb-6 pt-5 text-center shadow-lift ring-1 ring-black/5" aria-labelledby="tag-name">
          <div className="flex items-center justify-center gap-2 text-[15px] font-extrabold tracking-tight text-[#0E6E6E]">
            <LogoMark size={20} />
            tabyl
          </div>
          <div className="mx-auto mt-4 w-[70%] max-w-[340px]">
            {qr ? (
              <img src={qr} alt={t('tag.qrAlt', { name: child.first_name })} className="aspect-square w-full" data-testid="tag-qr" data-url={url} />
            ) : (
              <Skeleton className="aspect-square w-full rounded-[16px]" />
            )}
          </div>
          <h2 id="tag-name" className="mt-3 text-[26px] !text-[#14201f]">
            {child.first_name}
          </h2>
          <p className="mt-0.5 text-[14px] font-medium text-[#4a5a59]">{t('tag.printText')}</p>
        </section>

        {/* exactly three actions */}
        <div className="grid grid-cols-3 gap-2.5">
          {actions.map(({ key, icon: Icon, label, onClick }) => (
            <button
              key={key}
              type="button"
              onClick={onClick}
              disabled={!url}
              className={`flex min-h-[92px] flex-col items-center justify-center gap-2 rounded-[18px] border px-2 py-3 text-center text-[14px] font-semibold leading-tight transition active:scale-[.98] disabled:opacity-50 ${
                key === 'rotate' ? 'border-line bg-surface text-text hover:border-primary/60' : 'border-transparent bg-primary-soft text-primary-ink hover:brightness-[.97]'
              }`}
              data-testid={`tag-${key}`}
            >
              <Icon className="size-6" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        {token && (
          <Link to={`/t/${token}`} className="flex items-center justify-center gap-1.5 text-[15px] font-semibold text-primary underline-offset-4 hover:underline">
            <ExternalLink className="size-4" aria-hidden="true" />
            {t('tag.openFinder')}
          </Link>
        )}

        {/* print designs */}
        <section aria-labelledby="h-design" className="rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft sm:p-5">
          <h2 id="h-design" className="mb-3 text-[19px]">
            {t('tag.designTitle')}
          </h2>
          <div role="radiogroup" aria-labelledby="h-design" className="grid grid-cols-3 gap-2.5">
            {DESIGNS.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={design === d}
                onClick={() => setDesign(d)}
                className={`flex flex-col items-center gap-2 rounded-[16px] border-2 p-2.5 text-[13px] font-semibold leading-tight transition ${
                  design === d ? 'border-primary bg-primary-soft text-primary-ink' : 'border-line bg-surface text-muted hover:border-primary/50'
                }`}
              >
                <span className="grid h-16 w-full place-items-center" aria-hidden="true">
                  {qr && d === 'label' && (
                    <span className="flex h-10 w-[68px] items-center gap-1 rounded-[4px] border border-line bg-white p-1 shadow-soft">
                      <img src={qr} alt="" className="size-8" />
                      <span className="flex-1 space-y-1">
                        <span className="block h-1 rounded bg-[#0E6E6E]" />
                        <span className="block h-1 w-2/3 rounded bg-[#b8c7c6]" />
                      </span>
                    </span>
                  )}
                  {qr && d === 'sticker' && (
                    <span className="grid size-14 place-items-center rounded-full border border-line bg-white shadow-soft">
                      <img src={qr} alt="" className="size-8" />
                    </span>
                  )}
                  {qr && d === 'band' && (
                    <span className="flex h-6 w-full items-center gap-1 rounded-full border border-line bg-white px-1.5 shadow-soft">
                      <img src={qr} alt="" className="size-4" />
                      <span className="h-1 flex-1 rounded bg-[#b8c7c6]" />
                    </span>
                  )}
                </span>
                {t(`tag.design_${d}`)}
              </button>
            ))}
          </div>
        </section>

        {/* how to attach */}
        <section aria-labelledby="h-how" className="flex items-center gap-4 rounded-[22px] border border-line/70 bg-surface p-4 shadow-soft sm:p-5">
          <OnboardTag className="w-28 shrink-0" />
          <div className="min-w-0">
            <h2 id="h-how" className="mb-2 text-[18px]">
              {t('tag.howTitle')}
            </h2>
            <ol className="space-y-1.5 text-[14.5px] leading-snug text-text">
              {['tip1', 'tip2', 'tip3'].map((k, i) => (
                <li key={k} className="flex gap-2">
                  <span className="font-extrabold text-primary">{i + 1}.</span>
                  {t(`tag.${k}`)}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <p className="flex items-start gap-2 px-1 text-[13.5px] leading-snug text-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          {t('tag.privacyLine')}
        </p>
      </Page>

      {/* A4 sheet: 8 tags with cut marks (print only) */}
      {qr && (
        <div className={`print-sheet print-only print-${design}`} aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="print-cell">
              <TagFace design={design} qr={qr} name={child.first_name} kk={kk} ru={ru} />
            </div>
          ))}
        </div>
      )}

      <Sheet open={rotateOpen} onClose={() => setRotateOpen(false)} title={t('tag.rotateTitle')}>
        <p className="mb-5 text-[16px] leading-relaxed">{t('tag.rotateText')}</p>
        <Button onClick={rotate} loading={busy} data-autofocus data-testid="confirm-rotate">
          {t('tag.rotateBtn')}
        </Button>
      </Sheet>
    </>
  );
}
