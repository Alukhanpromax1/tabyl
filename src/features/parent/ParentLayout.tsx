import { createContext, useContext, useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useBackend } from '../../lib/backend';
import { useLive, useSession } from '../../lib/backend/hooks';
import type { Child, Incident, Session } from '../../lib/backend/types';
import { PageSkeleton } from '../../components/Page';
import { BottomNav } from '../../components/BottomNav';
import { kkAccusative } from '../../lib/i18n/kazakh';
import { toast } from '../../components/Toast';

interface ParentCtx {
  session: Session;
  child: Child;
  active: Incident | null;
  reloadChild: () => void;
}
const Ctx = createContext<ParentCtx | null>(null);
export const useParent = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useParent outside ParentLayout');
  return c;
};

/** Requires a session; sends to /setup when there is no child profile yet. */
export function RequireSession({ children }: { children: React.ReactNode }) {
  const { data: session, loading } = useSession();
  const loc = useLocation();
  if (loading && session === undefined) return <PageSkeleton />;
  if (!session) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <>{children}</>;
}

let alertAudio: HTMLAudioElement | null = null;
export function playAlert() {
  try {
    alertAudio ??= new Audio('sounds/alert.wav');
    alertAudio.currentTime = 0;
    void alertAudio.play().catch(() => undefined);
  } catch {
    /* ignore */
  }
  navigator.vibrate?.([200, 100, 200]);
}

/** Sound + vibration + browser notification when a finder contacts the family. */
function AlertWatcher({ child, active }: { child: Child; active: Incident | null }) {
  const { t, i18n } = useTranslation();
  const nav = useNavigate();
  const seen = useRef<string | null>(sessionStorage.getItem('tabyl:alerted'));
  useEffect(() => {
    const stamp = active?.finder_contact_at ? `${active.id}:${active.finder_contact_at}` : null;
    if (!stamp || seen.current === stamp) return;
    // first render after login: don't alert for contacts older than 2 minutes
    if (seen.current === null && Date.now() - Date.parse(active!.finder_contact_at!) > 120_000) {
      seen.current = stamp;
      sessionStorage.setItem('tabyl:alerted', stamp);
      return;
    }
    seen.current = stamp;
    sessionStorage.setItem('tabyl:alerted', stamp);
    playAlert();
    const title =
      i18n.language === 'kk'
        ? t('parent.notifTitle', { nameAcc: kkAccusative(child.first_name) })
        : t('parent.notifTitle', { name: child.first_name });
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        const n = new Notification(title, { body: t('parent.notifBody'), icon: 'icons/icon-192.png', tag: active!.id });
        n.onclick = () => {
          window.focus();
          nav(`/app/incident/${active!.id}`);
        };
      } catch {
        /* some mobile browsers only allow SW notifications */
      }
    } else toast(title, 'info');
  }, [active, child.first_name, t, i18n.language, nav]);
  return null;
}

export default function ParentLayout() {
  const backend = useBackend();
  const { data: session, loading: sessionLoading } = useSession();
  const childQ = useLive(() => backend.getMyChild(), ['auth'], [session?.user_id]);
  const child = childQ.data;
  const activeQ = useLive(
    () => (child ? backend.getActiveIncident(child.id) : Promise.resolve(null)),
    [child && `child:${child.id}`],
    [child?.id],
  );
  const loc = useLocation();

  if (session === undefined || (sessionLoading && !session)) return <PageSkeleton />;
  if (!session) return <Navigate to="/login" replace />;
  if (childQ.loading && child === undefined) return <PageSkeleton />;
  if (!child) return <Navigate to="/setup" replace />;

  const hideNav = /^\/app\/incident\//.test(loc.pathname);
  return (
    <Ctx.Provider value={{ session, child, active: activeQ.data ?? null, reloadChild: () => void childQ.reload() }}>
      <AlertWatcher child={child} active={activeQ.data ?? null} />
      <div className={hideNav ? '' : 'pb-[calc(64px+var(--safe-bottom)+16px)]'}>
        <Outlet />
      </div>
      {!hideNav && <BottomNav />}
    </Ctx.Provider>
  );
}
