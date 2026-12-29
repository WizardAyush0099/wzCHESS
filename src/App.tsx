import { useEffect, useMemo, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ClerkProvider } from '@clerk/clerk-react';
import { lazy, Suspense } from 'react';
import { ClerkAuthProvider, LocalAuthProvider, clerkPublishableKey, isClerkConfigured, useAuth } from './lib/auth';
import { useDB } from './lib/useDB';
import Layout, { FullPageLoader } from './components/Layout';

const AuthPages = {
  Landing: lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LandingPage }))),
  SignIn: lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.SignInPage }))),
  SignUp: lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.SignUpPage }))),
  Forgot: lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage }))),
  Onboarding: lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.OnboardingPage }))),
};
const Dashboard = lazy(() => import('./pages/Dashboard'));
const GamePage = lazy(() => import('./pages/GamePage'));
const PlayPages = {
  Hub: lazy(() => import('./pages/PlayPages').then((m) => ({ default: m.PlayHubPage }))),
  Computer: lazy(() => import('./pages/PlayPages').then((m) => ({ default: m.PlayComputerPage }))),
  Bots: lazy(() => import('./pages/PlayPages').then((m) => ({ default: m.BotArenaPage }))),
  Local: lazy(() => import('./pages/PlayPages').then((m) => ({ default: m.LocalPlayPage }))),
  Variants: lazy(() => import('./pages/PlayPages').then((m) => ({ default: m.VariantsPage }))),
};
const Online = {
  Lobby: lazy(() => import('./pages/OnlinePlay').then((m) => ({ default: m.OnlinePage }))),
  Room: lazy(() => import('./pages/OnlinePlay').then((m) => ({ default: m.OnlineRoomPage }))),
};
const Analysis = {
  Board: lazy(() => import('./pages/AnalysisPages').then((m) => ({ default: m.AnalysisPage }))),
  ReviewIndex: lazy(() => import('./pages/ArchivePages').then((m) => ({ default: m.ReviewIndexPage }))),
  History: lazy(() => import('./pages/ArchivePages').then((m) => ({ default: m.HistoryPage }))),
  Highlights: lazy(() => import('./pages/ArchivePages').then((m) => ({ default: m.HighlightsPage }))),
  Mistakes: lazy(() => import('./pages/ArchivePages').then((m) => ({ default: m.MistakesPage }))),
  Review: lazy(() => import('./pages/ReviewPage')),
};
const Puzzles = {
  Home: lazy(() => import('./pages/PuzzlePages').then((m) => ({ default: m.PuzzlesPage }))),
  Rush: lazy(() => import('./pages/PuzzlePages').then((m) => ({ default: m.PuzzleRushPage }))),
  Streak: lazy(() => import('./pages/PuzzlePages').then((m) => ({ default: m.PuzzleStreakPage }))),
  Train: lazy(() => import('./pages/PuzzlePages').then((m) => ({ default: m.PuzzleTrainPage }))),
};
const Learn = {
  Lessons: lazy(() => import('./pages/LearnPages').then((m) => ({ default: m.LessonsPage }))),
  Lesson: lazy(() => import('./pages/LearnPages').then((m) => ({ default: m.LessonPage }))),
  Coaches: lazy(() => import('./pages/LearnPages').then((m) => ({ default: m.CoachesPage }))),
  Coach: lazy(() => import('./pages/LearnPages').then((m) => ({ default: m.CoachPage }))),
  Endgames: lazy(() => import('./pages/LearnPages').then((m) => ({ default: m.EndgamesPage }))),
};
const Openings = {
  Explorer: lazy(() => import('./pages/OpeningPages').then((m) => ({ default: m.OpeningsPage }))),
  Trainer: lazy(() => import('./pages/OpeningPages').then((m) => ({ default: m.OpeningTrainerPage }))),
};
const Community = {
  Tournaments: lazy(() => import('./pages/CommunityPages').then((m) => ({ default: m.TournamentsPage }))),
  Tournament: lazy(() => import('./pages/CommunityPages').then((m) => ({ default: m.TournamentDetailPage }))),
  Leaderboards: lazy(() => import('./pages/CommunityPages').then((m) => ({ default: m.LeaderboardsPage }))),
  Friends: lazy(() => import('./pages/CommunityPages').then((m) => ({ default: m.FriendsPage }))),
  Clubs: lazy(() => import('./pages/CommunityPages').then((m) => ({ default: m.ClubsPage }))),
  Messages: lazy(() => import('./pages/CommunityPages').then((m) => ({ default: m.MessagesPage }))),
  Notifications: lazy(() => import('./pages/CommunityPages').then((m) => ({ default: m.NotificationsPage }))),
  Admin: lazy(() => import('./pages/CommunityPages').then((m) => ({ default: m.AdminPage }))),
};
const Shop = {
  Shop: lazy(() => import('./pages/ShopPages').then((m) => ({ default: m.ShopPage }))),
  Cart: lazy(() => import('./pages/ShopPages').then((m) => ({ default: m.CartPage }))),
  Events: lazy(() => import('./pages/ShopPages').then((m) => ({ default: m.EventsPage }))),
};
const Account = {
  Profile: lazy(() => import('./pages/ProfilePages').then((m) => ({ default: m.ProfilePage }))),
  Stats: lazy(() => import('./pages/ProfilePages').then((m) => ({ default: m.StatsPage }))),
  Settings: lazy(() => import('./pages/ProfilePages').then((m) => ({ default: m.SettingsPage }))),
};

function ThemeSync() {
  const { user } = useAuth();
  const db = useDB();
  const theme = user ? db.preferences[user.id]?.theme ?? 'dark' : 'dark';
  useEffect(() => {
    const resolve = () => {
      const actual = theme === 'system' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : theme;
      document.documentElement.dataset.theme = actual;
    };
    resolve();
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', resolve);
    return () => mq.removeEventListener('change', resolve);
  }, [theme]);
  return null;
}

function LandingGate() {
  const { status, user } = useAuth();
  if (status === 'loading') return <FullPageLoader />;
  return <Navigate to={user && !user.onboardingComplete ? '/onboarding' : '/dashboard'} replace />;
}

function Protected({ children, allowOnboarding = false }: { children: ReactNode; allowOnboarding?: boolean }) {
  const { status, user } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageLoader label="Signing you in…" />;
  if (!user) return <Navigate to="/sign-in" replace state={{ from: location.pathname + location.search }} />;
  if (!user.onboardingComplete && !allowOnboarding) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

function OnboardingGate() {
  const { status, user } = useAuth();
  if (status === 'loading') return <FullPageLoader label="Signing you in…" />;
  if (!user) return <Navigate to="/sign-in" replace />;
  if (user.onboardingComplete) return <Navigate to="/dashboard" replace />;
  return (
    <Suspense fallback={<FullPageLoader />}>
      <AuthPages.Onboarding />
    </Suspense>
  );
}

function AppRoutes() {
  const { status, user } = useAuth();
  const ready = useMemo(() => status !== 'loading', [status]);
  void ready;
  return (
    <Routes>
      <Route path="/" element={<LandingGate />} />
      <Route path="/sign-in" element={<Suspense fallback={<FullPageLoader />}><AuthPages.SignIn /></Suspense>} />
      <Route path="/sign-up" element={<Suspense fallback={<FullPageLoader />}><AuthPages.SignUp /></Suspense>} />
      <Route path="/forgot-password" element={<Suspense fallback={<FullPageLoader />}><AuthPages.Forgot /></Suspense>} />
      <Route path="/onboarding" element={<OnboardingGate />} />

      <Route element={<Protected><Layout /></Protected>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/play" element={<PlayPages.Hub />} />
        <Route path="/play/online" element={<Online.Lobby />} />
        <Route path="/play/online/room/:code" element={<Online.Room />} />
        <Route path="/game" element={<GamePage />} />
        <Route path="/play/computer" element={<PlayPages.Computer />} />
        <Route path="/play/local" element={<PlayPages.Local />} />
        <Route path="/play/bots" element={<PlayPages.Bots />} />
        <Route path="/puzzles" element={<Puzzles.Home />} />
        <Route path="/puzzles/rush" element={<Puzzles.Rush />} />
        <Route path="/puzzle-rush" element={<Puzzles.Rush />} />
        <Route path="/puzzles/streak" element={<Puzzles.Streak />} />
        <Route path="/puzzle-streak" element={<Puzzles.Streak />} />
        <Route path="/puzzles/train" element={<Puzzles.Train />} />
        <Route path="/analysis" element={<Analysis.Board />} />
        <Route path="/review" element={<Analysis.ReviewIndex />} />
        <Route path="/review/:gameId" element={<Analysis.Review />} />
        <Route path="/history" element={<Analysis.History />} />
        <Route path="/highlights" element={<Analysis.Highlights />} />
        <Route path="/mistakes" element={<Analysis.Mistakes />} />
        <Route path="/openings" element={<Openings.Explorer />} />
        <Route path="/opening-trainer" element={<Openings.Trainer />} />
        <Route path="/endgames" element={<Learn.Endgames />} />
        <Route path="/lessons" element={<Learn.Lessons />} />
        <Route path="/lessons/:lessonId" element={<Learn.Lesson />} />
        <Route path="/coaches" element={<Learn.Coaches />} />
        <Route path="/coaches/:coachId" element={<Learn.Coach />} />
        <Route path="/tournaments" element={<Community.Tournaments />} />
        <Route path="/tournaments/:id" element={<Community.Tournament />} />
        <Route path="/leaderboards" element={<Community.Leaderboards />} />
        <Route path="/friends" element={<Community.Friends />} />
        <Route path="/clubs" element={<Community.Clubs />} />
        <Route path="/messages" element={<Community.Messages />} />
        <Route path="/notifications" element={<Community.Notifications />} />
        <Route path="/admin" element={<Community.Admin />} />
        <Route path="/shop" element={<Shop.Shop />} />
        <Route path="/cart" element={<Shop.Cart />} />
        <Route path="/events" element={<Shop.Events />} />
        <Route path="/profile" element={<Account.Profile />} />
        <Route path="/profile/:username" element={<Account.Profile />} />
        <Route path="/stats" element={<Account.Stats />} />
        <Route path="/settings" element={<Account.Settings />} />
        <Route path="/variants" element={<PlayPages.Variants />} />
        <Route path="/variants/:variantId" element={<PlayPages.Variants />} />
      </Route>

      <Route path="*" element={<Navigate to={user ? '/dashboard' : '/'} replace />} />
    </Routes>
  );
}

function AppWithAuth() {
  return (
    <>
      <ThemeSync />
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
        <Suspense fallback={<FullPageLoader />}>
          <AppRoutes />
        </Suspense>
      </BrowserRouter>
    </>
  );
}

export default function App() {
  const clerkKey = clerkPublishableKey;
  if (isClerkConfigured && clerkKey) {
    return (
      <ClerkProvider publishableKey={clerkKey} afterSignOutUrl={import.meta.env.BASE_URL || '/'}>
        <ClerkAuthProvider>
          <AppWithAuth />
        </ClerkAuthProvider>
      </ClerkProvider>
    );
  }
  return (
    <LocalAuthProvider>
      <AppWithAuth />
    </LocalAuthProvider>
  );
}
