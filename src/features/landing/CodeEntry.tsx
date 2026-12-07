import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { KeyRound } from 'lucide-react';
import { useBackend } from '../../lib/backend';
import { normalizeCode } from '../../lib/tokens';
import { Button } from '../../components/Button';

/** «Ввести код»: the 6-symbol backup code from a tag whose QR does not scan → the finder page. */
export function CodeEntry() {
  const { t } = useTranslation();
  const backend = useBackend();
  const nav = useNavigate();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const c = normalizeCode(code);
    if (!c) return setError(true);
    setBusy(true);
    try {
      const token = await backend.findTagByCode(c);
      if (token) nav(`/t/${token}`);
      else setError(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-[20px] border border-line/70 bg-surface p-4 shadow-soft" aria-labelledby="code-title" data-testid="code-entry">
      <h2 id="code-title" className="flex items-center gap-2 text-[16px] font-bold leading-snug">
        <KeyRound className="size-5 shrink-0 text-primary" aria-hidden="true" />
        {t('landing.codeTitle')}
      </h2>
      <div className="mt-3 flex gap-2">
        <label className="sr-only" htmlFor="tag-code">
          {t('landing.codeInput')}
        </label>
        <input
          id="tag-code"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setError(false);
          }}
          placeholder={t('landing.codeInput')}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={8}
          size={8}
          aria-invalid={error || undefined}
          aria-describedby={error ? 'code-error' : undefined}
          className="min-h-12 min-w-0 flex-1 rounded-[14px] border border-line bg-bg px-3.5 font-mono text-[18px] font-bold tracking-[0.16em] text-text placeholder:font-sans placeholder:text-[15px] placeholder:font-medium placeholder:tracking-normal placeholder:text-muted focus:border-primary focus:outline-none"
          data-testid="code-input"
        />
        <Button type="submit" block={false} loading={busy} className="shrink-0 px-5" data-testid="code-go">
          {t('landing.codeGo')}
        </Button>
      </div>
      {error && (
        <p id="code-error" role="alert" className="mt-2 text-[14px] font-semibold text-alarm">
          {t('landing.codeNotFound')}
        </p>
      )}
    </form>
  );
}
