import { Phone, BellRing } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LinkButton, Button } from '../../components/Button';

/** "102-ге қоңырау" is always reachable at the bottom of every finder sub-screen. */
export function StickyBar({ onNotify }: { onNotify?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="no-print fixed inset-x-0 bottom-0 z-[700] border-t border-line bg-surface/95 px-4 pb-[calc(var(--safe-bottom)+12px)] pt-3 backdrop-blur-md">
      <div className="mx-auto flex max-w-xl gap-2.5">
        {onNotify && (
          <Button size="xl" className="flex-[1.3] !text-[19px]" onClick={onNotify} icon={<BellRing className="size-6" aria-hidden="true" />}>
            {t('finder.notify')}
          </Button>
        )}
        <LinkButton href="tel:102" variant="alarmOutline" size="xl" className="flex-1 !text-[19px]" icon={<Phone className="size-6" aria-hidden="true" />}>
          {t('finder.call102')}
        </LinkButton>
      </div>
    </div>
  );
}
