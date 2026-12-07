import { useState } from 'react';
import { LocateFixed, MapPin, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { locate } from '../../lib/geo/locate';
import type { GeoFix } from '../../lib/backend/types';

type Props = {
  open: boolean;
  onClose: () => void;
  onSend: (fix: GeoFix | null, placeText: string) => Promise<void>;
};

/** Explains why we ask for location, then sends it. If denied → type a landmark instead. */
export function NotifySheet({ open, onClose, onSend }: Props) {
  const { t } = useTranslation();
  const [stage, setStage] = useState<'ask' | 'locating' | 'landmark' | 'sending'>('ask');
  const [place, setPlace] = useState('');

  const share = async () => {
    setStage('locating');
    try {
      const fix = await locate();
      setStage('sending');
      await onSend(fix, '');
      setStage('ask');
    } catch {
      setStage('landmark');
    }
  };

  const sendPlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!place.trim()) return;
    setStage('sending');
    try {
      await onSend(null, place.trim());
      setPlace('');
      setStage('ask');
    } catch {
      setStage('landmark');
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={stage === 'landmark' ? t('finder.landmarkLabel') : t('finder.geoTitle')}>
      {stage !== 'landmark' ? (
        <div className="space-y-5">
          <div className="flex gap-3 rounded-[16px] bg-primary-soft p-4 text-[17px] leading-snug text-primary-ink">
            <MapPin className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
            {t('finder.geoText')}
          </div>
          <Button
            size="xl"
            onClick={share}
            loading={stage === 'locating' || stage === 'sending'}
            icon={<LocateFixed className="size-6" aria-hidden="true" />}
            data-autofocus
          >
            {stage === 'locating' ? t('finder.locating') : t('finder.geoAllow')}
          </Button>
          <button type="button" onClick={() => setStage('landmark')} className="w-full min-h-12 text-[16px] font-semibold text-primary underline-offset-4 hover:underline">
            {t('finder.landmarkQ')}
          </button>
        </div>
      ) : (
        <form onSubmit={sendPlace} className="space-y-4">
          <p className="text-[16px] text-muted">{t('finder.geoDenied')}</p>
          <Field
            label={t('finder.landmarkLabel')}
            placeholder={t('finder.landmarkQ')}
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            maxLength={200}
            autoFocus
          />
          <Button size="xl" type="submit" disabled={!place.trim()} icon={<Send className="size-6" aria-hidden="true" />}>
            {t('finder.sendPlace')}
          </Button>
        </form>
      )}
    </Sheet>
  );
}
