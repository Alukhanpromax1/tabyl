import { Copy, Phone, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, LinkButton } from '../../components/Button';
import { toast } from '../../components/Toast';

/** Shown after 3:00 without a parent reply: ready script for the 102 operator. */
export function EscalationCard({ script }: { script: string }) {
  const { t } = useTranslation();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(script);
      toast(t('common.copied'), 'success');
    } catch {
      toast(t('common.error'), 'error');
    }
  };
  return (
    <section role="alert" className="rounded-[20px] border-2 border-alarm bg-surface p-5 shadow-soft" data-testid="escalation">
      <h2 className="flex items-start gap-2.5 text-[21px] !text-alarm">
        <TriangleAlert className="mt-0.5 size-7 shrink-0" aria-hidden="true" />
        {t('finder.escalateTitle')}
      </h2>
      <p className="mt-4 text-[15px] font-semibold text-muted">{t('finder.scriptLabel')}</p>
      <blockquote className="mt-1.5 rounded-[16px] bg-bg p-4 text-[18px] leading-relaxed text-text" data-testid="script">
        {script}
      </blockquote>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Button variant="outline" onClick={copy} icon={<Copy className="size-5" aria-hidden="true" />}>
          {t('common.copy')}
        </Button>
        <LinkButton href="tel:102" variant="alarm" icon={<Phone className="size-5" aria-hidden="true" />}>
          {t('finder.call102')}
        </LinkButton>
      </div>
    </section>
  );
}
