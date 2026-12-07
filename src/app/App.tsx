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
const FinderPage = lazy(() => import('../features/finder/FinderPage'));
const HelperPage = lazy(() => import('../features/helper/HelperPage'));
const PrivacyPage = lazy(() => import('../features/privacy/PrivacyPage'));
const AboutPage = lazy(() => import('../features/about/AboutPage'));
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
          <Route path="/app" element={<ParentHome />} />
          <Route path="/app/tag" element={<TagPage />} />
          <Route path="/app/history" element={<HistoryPage />} />
          <Route path="/app/profile" element={<ProfilePage />} />
          <Route path="/app/incident/:id" element={<IncidentPage />} />
          <Route path="/t/:token" element={<FinderPage />} />
          <Route path="/h/:helperToken" element={<HelperPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/about" element={<AboutPage />} />
          {Gallery && <Route path="/dev/illustrations" element={<Gallery />} />}
        </Routes>
      </Suspense>
      </BackendProvider>
      <ToastHost />
    </HashRouter>
  );
}
