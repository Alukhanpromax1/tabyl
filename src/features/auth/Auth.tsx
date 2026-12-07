import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlayCircle } from 'lucide-react';
import { useBackend } from '../../lib/backend';
import { isBackendError } from '../../lib/backend/errors';
import { TopBar } from '../../components/TopBar';
import { Page } from '../../components/Page';
import { Field } from '../../components/Field';
import { Button } from '../../components/Button';
import { DEMO_EMAIL, DEMO_PASSWORD } from '../../data/demo';
import { PatternBg } from '../../illustrations';
import { LogoMark } from '../../components/Logo';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** In Local mode auth is simulated, but the screens behave the same. */
export async function enterDemo(backend: ReturnType<typeof useBackend>, nav: (to: string) => void) {
  await backend.signIn(DEMO_EMAIL, DEMO_PASSWORD).catch(async () => {
    await backend.resetDemo();
    await backend.signIn(DEMO_EMAIL, DEMO_PASSWORD);
  });
  nav('/app');
}

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useTranslation();
  const backend = useBackend();
  const nav = useNavigate();
  const loc = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; name?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const isLogin = mode === 'login';
  const from = (loc.state as { from?: string } | null)?.from ?? '/app';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!EMAIL_RE.test(email.trim())) errs.email = t('auth.errEmail');
    if (password.length < 8) errs.password = t('auth.errPassword');
    if (!isLogin && !name.trim()) errs.name = t('auth.errName');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      if (isLogin) {
        await backend.signIn(email, password);
        nav(from, { replace: true });
      } else {
        const r = await backend.signUp(email, password, name);
        if (r === 'confirm_email') setErrors({ form: t('auth.errConfirm') });
        else nav('/setup', { replace: true });
      }
    } catch (err) {
      setErrors({
        form: isBackendError(err, 'wrong_credentials')
          ? t('auth.errWrong')
          : isBackendError(err, 'exists')
            ? t('auth.errExists')
            : t('common.error'),
      });
    } finally {
      setBusy(false);
    }
  };

  const demo = async () => {
    setDemoBusy(true);
    try {
      await enterDemo(backend, (to) => nav(to));
    } finally {
      setDemoBusy(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <TopBar back="/" logo={false} theme />
      <Page className="pb-10">
        <div className="relative mb-6 overflow-hidden rounded-[24px] bg-primary-soft px-5 py-6">
          <PatternBg />
          <LogoMark size={44} className="relative" />
          <h1 className="relative mt-3 text-[28px]">{isLogin ? t('auth.loginTitle') : t('auth.registerTitle')}</h1>
          <p className="relative mt-1 text-primary-ink/80">{isLogin ? t('auth.loginSub') : t('auth.registerSub')}</p>
        </div>

        <form onSubmit={submit} noValidate className="space-y-4">
          {!isLogin && (
            <Field label={t('auth.name')} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="given-name" maxLength={40} />
          )}
          <Field
            label={t('auth.email')}
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
          />
          <Field
            label={t('auth.password')}
            type="password"
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            help={t('auth.passwordHint')}
          />
          {errors.form && (
            <p role="alert" className="rounded-[14px] bg-alarm/10 px-4 py-3 text-[15px] font-medium text-alarm">
              {errors.form}
            </p>
          )}
          <Button type="submit" loading={busy}>
            {isLogin ? t('auth.submitLogin') : t('auth.submitRegister')}
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3 text-[14px] text-muted">
          <span className="h-px flex-1 bg-line" />
          {t('auth.or')}
          <span className="h-px flex-1 bg-line" />
        </div>
        <Button variant="soft" onClick={demo} loading={demoBusy} icon={<PlayCircle className="size-5" aria-hidden="true" />} data-testid="demo-login">
          {t('auth.demo')}
        </Button>
        {backend.mode === 'local' && <p className="mt-3 text-center text-[14px] text-muted">{t('auth.localNote')}</p>}

        <p className="mt-8 text-center text-[16px] text-muted">
          {isLogin ? t('auth.noAccount') : t('auth.haveAccount')}{' '}
          <Link to={isLogin ? '/register' : '/login'} className="font-semibold text-primary underline-offset-4 hover:underline">
            {isLogin ? t('landing.ctaRegister') : t('landing.ctaLogin')}
          </Link>
        </p>
      </Page>
    </div>
  );
}
