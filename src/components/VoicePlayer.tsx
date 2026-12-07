import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface Clip {
  id: string;
  label: string;
  url: string;
  duration_s: number;
  placeholder?: boolean;
}

type Props = {
  clips: Clip[];
  onPlayed?: (clip: Clip) => void;
  highlight?: boolean;
  size?: 'lg' | 'xl';
  emptyText?: string;
};

/** Big "parent's voice" buttons, each with its transcript. One clip plays at a time. */
export function VoicePlayer({ clips, onPlayed, highlight, size = 'xl', emptyText }: Props) {
  const { t } = useTranslation();
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => () => audio.current?.pause(), []);

  const toggle = (c: Clip) => {
    if (playing === c.id) {
      audio.current?.pause();
      setPlaying(null);
      return;
    }
    audio.current?.pause();
    const a = new Audio(c.url);
    audio.current = a;
    a.ontimeupdate = () => setProgress(a.duration ? a.currentTime / a.duration : 0);
    a.onended = () => {
      setPlaying(null);
      setProgress(0);
    };
    a.onerror = () => setPlaying(null);
    setPlaying(c.id);
    setProgress(0);
    void a.play().catch(() => setPlaying(null));
    onPlayed?.(c);
  };

  if (!clips.length) return emptyText ? <p className="text-muted">{emptyText}</p> : null;

  return (
    <ul className="space-y-3">
      {clips.map((c) => {
        const on = playing === c.id;
        return (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => toggle(c)}
              aria-pressed={on}
              aria-label={t('voice.play', { label: c.label })}
              className={`relative flex w-full items-center gap-4 overflow-hidden rounded-[18px] border-2 px-4 text-left transition duration-200 ease-tabyl active:scale-[.98]
                ${size === 'xl' ? 'min-h-[76px] py-3' : 'min-h-16 py-2.5'}
                ${highlight ? 'border-warm bg-warm/15 shadow-soft' : on ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:border-primary'}`}
            >
              {on && (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 bg-primary/10 transition-[width] duration-200"
                  style={{ width: `${progress * 100}%` }}
                />
              )}
              <span className="relative grid size-12 shrink-0 place-items-center rounded-full bg-primary text-on-primary">
                {on ? <Pause className="size-6" aria-hidden="true" /> : <Play className="size-6 translate-x-[1px]" aria-hidden="true" />}
              </span>
              <span className="relative min-w-0 flex-1">
                <span className="block text-[17px] font-semibold leading-snug text-primary-ink">«{c.label}»</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-[14px] text-muted">
                  <Volume2 className="size-4" aria-hidden="true" />
                  {t('voice.seconds', { s: c.duration_s })}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
