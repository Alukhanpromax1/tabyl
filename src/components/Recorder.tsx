import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Mic, Pause, Play, RotateCcw, Square } from 'lucide-react';
import { Button } from './Button';
import { Field } from './Field';

const MAX_S = 15;
const BARS = 40;

type Props = {
  suggestions: string[];
  onSave: (blob: Blob, label: string, durationS: number) => Promise<void>;
};

function pickMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find((m) => MediaRecorder.isTypeSupported?.(m));
}

/** MediaRecorder with a live level meter, 15 s cap, preview, transcript label and save. */
export function Recorder({ suggestions, onSave }: Props) {
  const { t } = useTranslation();
  const [state, setState] = useState<'idle' | 'recording' | 'review' | 'saving'>('idle');
  const [error, setError] = useState<'noMic' | 'unsupported' | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array(BARS).fill(0.04));
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [label, setLabel] = useState(suggestions[0] ?? '');
  const [playing, setPlaying] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const ctx = useRef<AudioContext | null>(null);
  const raf = useRef(0);
  const started = useRef(0);
  const audio = useRef<HTMLAudioElement | null>(null);

  const cleanup = () => {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((tr) => tr.stop());
    stream.current = null;
    void ctx.current?.close().catch(() => undefined);
    ctx.current = null;
  };
  useEffect(() => () => {
    cleanup();
    audio.current?.pause();
  }, []);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  const start = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return setError('unsupported');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      stream.current = s;
      const mime = pickMime();
      const r = new MediaRecorder(s, mime ? { mimeType: mime } : undefined);
      const chunks: BlobPart[] = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        const b = new Blob(chunks, { type: r.mimeType || 'audio/webm' });
        setBlob(b);
        setUrl(URL.createObjectURL(b));
        setState('review');
        cleanup();
      };
      rec.current = r;
      // level meter
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ac = new AC();
      ctx.current = ac;
      const an = ac.createAnalyser();
      an.fftSize = 512;
      ac.createMediaStreamSource(s).connect(an);
      const buf = new Uint8Array(an.fftSize);
      started.current = performance.now();
      const tick = () => {
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += ((v - 128) / 128) ** 2;
        const rms = Math.min(1, Math.sqrt(sum / buf.length) * 3.2);
        setLevels((l) => [...l.slice(1), Math.max(0.04, rms)]);
        const secs = (performance.now() - started.current) / 1000;
        setElapsed(secs);
        if (secs >= MAX_S) {
          if (r.state === 'recording') r.stop();
          return;
        }
        raf.current = requestAnimationFrame(tick);
      };
      r.start();
      setState('recording');
      setLevels(Array(BARS).fill(0.04));
      raf.current = requestAnimationFrame(tick);
    } catch {
      cleanup();
      setError('noMic');
    }
  };

  const stop = () => {
    if (rec.current?.state === 'recording') rec.current.stop();
  };

  const togglePlay = () => {
    if (!url) return;
    if (playing) {
      audio.current?.pause();
      setPlaying(false);
      return;
    }
    const a = new Audio(url);
    audio.current = a;
    a.onended = () => setPlaying(false);
    void a.play().then(() => setPlaying(true), () => setPlaying(false));
  };

  const save = async () => {
    if (!blob) return;
    setState('saving');
    try {
      await onSave(blob, label.trim() || suggestions[0] || '', Math.max(1, Math.round(elapsed)));
      setBlob(null);
      setUrl(null);
      setElapsed(0);
      setLevels(Array(BARS).fill(0.04));
      setState('idle');
    } catch {
      setState('review');
    }
  };

  const pct = Math.min(1, elapsed / MAX_S);

  return (
    <div className="rounded-[20px] border border-line/70 bg-surface p-4 shadow-soft">
      {/* waveform */}
      <div
        className={`relative flex h-20 items-center gap-[3px] overflow-hidden rounded-[14px] px-3 ${state === 'recording' ? 'bg-alarm/6' : 'bg-primary-soft'}`}
        aria-hidden="true"
      >
        {levels.map((v, i) => (
          <span
            key={i}
            className={`flex-1 rounded-full transition-[height] duration-75 ${state === 'recording' ? 'bg-alarm/80' : 'bg-primary/60'}`}
            style={{ height: `${Math.round(8 + v * 56)}px` }}
          />
        ))}
        {state !== 'idle' && (
          <span className="absolute bottom-0 left-0 h-1 bg-alarm/70 transition-[width]" style={{ width: `${pct * 100}%` }} />
        )}
      </div>
      <p className="mt-2 flex items-center justify-between text-[13.5px] font-semibold text-muted" aria-live="polite">
        <span>{state === 'recording' ? t('recorder.recording', { s: Math.floor(elapsed) }) : t('recorder.max')}</span>
        <span className="font-mono tabular-nums">
          0:{String(Math.floor(elapsed)).padStart(2, '0')} / 0:{MAX_S}
        </span>
      </p>

      {error && <p className="mt-2 rounded-[12px] bg-alarm/8 px-3 py-2 text-[14px] font-medium text-alarm" role="alert">{t(`recorder.${error}`)}</p>}

      <div className="mt-3">
        {state === 'idle' && (
          <Button onClick={start} icon={<Mic className="size-5" aria-hidden="true" />} data-testid="rec-start">
            {t('recorder.start')}
          </Button>
        )}
        {state === 'recording' && (
          <Button variant="alarm" onClick={stop} icon={<Square className="size-4 fill-current" aria-hidden="true" />} data-testid="rec-stop">
            {t('recorder.stop')}
          </Button>
        )}
        {(state === 'review' || state === 'saving') && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="soft" size="sm" onClick={togglePlay} icon={playing ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}>
                {playing ? t('recorder.pause') : t('recorder.play')}
              </Button>
              <Button variant="outline" size="sm" onClick={start} icon={<RotateCcw className="size-5" aria-hidden="true" />}>
                {t('recorder.again')}
              </Button>
            </div>
            <Field label={t('recorder.labelLabel')} placeholder={t('recorder.labelPh')} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} />
            <Button onClick={save} loading={state === 'saving'} data-testid="rec-save">
              {t('recorder.save')}
            </Button>
          </div>
        )}
      </div>

      {suggestions.length > 0 && state !== 'recording' && (
        <div className="mt-4">
          <p className="mb-2 text-[12.5px] font-bold uppercase tracking-[0.06em] text-muted">{t('setup.suggestions')}</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setLabel(s)}
                aria-pressed={label === s}
                className={`rounded-full border px-3 py-2 text-left text-[14px] leading-snug transition ${
                  label === s ? 'border-primary bg-primary-soft font-semibold text-primary-ink' : 'border-line bg-bg text-text hover:border-primary/60'
                }`}
              >
                «{s}»
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
