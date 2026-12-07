import { lazy, Suspense } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { ToastHost } from '../components/Toast';
import { PageSkeleton } from '../components/Page';
import { BackendProvider } from '../lib/backend';

const Landing = lazy(() => import('../features/landing/Landing'));
const Onboarding = lazy(() => import('../features/onboarding/Onboarding'));
const Auth = lazy(() => import('../features/auth/Auth'));
const SetupWizard = lazy(() => import('../features/setup/SetupWizard'));
const ParentHome = lazy(() => import('../features/parent/ParentHome'));
const TagPage = lazy(() => import('../features/parent/TagPage'));
const HistoryPage = lazy(() => import('../features/parent/HistoryPage'));
const ProfilePage = lazy(() => import('../features/parent/ProfilePage'));
const IncidentPage = lazy(() => import('../features/parent/IncidentPage'));
const ParentLayout = lazy(() => import('../features/parent/ParentLayout'));
const FinderPage = lazy(() => import('../features/finder/FinderPage'));
const HelperPage = lazy(() => import('../features/helper/HelperPage'));
const PrivacyPage = lazy(() => import('../features/privacy/PrivacyPage'));
const AboutPage = lazy(() => import('../features/about/AboutPage'));
const DemoPanel = lazy(() => import('../features/demo/DemoPanel').then((m) => ({ default: m.DemoPanel })));
const NotFound = lazy(() => import('../features/notfound/NotFound'));
const Gallery = import.meta.env.DEV ? lazy(() => import('../features/dev/Gallery')) : null;

export function App() {
  return (
    <HashRouter>
      <BackendProvider>
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/register" element={<Auth mode="register" />} />
          <Route path="/setup" element={<SetupWizard />} />
          <Route path="/app" element={<ParentLayout />}>
            <Route index element={<ParentHome />} />
            <Route path="tag" element={<TagPage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="incident/:id" element={<IncidentPage />} />
          </Route>
          <Route path="/t/:token" element={<FinderPage />} />
          <Route path="/h/:helperToken" element={<HelperPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/about" element={<AboutPage />} />
          {Gallery && <Route path="/dev/illustrations" element={<Gallery />} />}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <Suspense fallback={null}>
        <DemoPanel />
      </Suspense>
      </BackendProvider>
      <ToastHost />
    </HashRouter>
  );
}
