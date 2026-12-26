import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import type {
  Category,
  ClientQuestion,
  Difficulty,
  HackathonConfig,
  Language,
  LeaderboardEntry,
  PlatformStats,
  SessionSummary,
  SubmissionResult,
  UserProfile,
} from './types';
import {
  getPerformanceRating,
  loadGuestProfile,
  loadLeaderboard,
  loadUserDashboardData,
  saveCompletedSession,
  saveSubmissionRecord,
} from './services/storage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingView } from './components/LandingView';
import { ChallengesView } from './components/ChallengesView';
import { LeaderboardView } from './components/LeaderboardView';
import { DashboardView } from './components/DashboardView';
import { SetupModal } from './components/SetupModal';
import { ArenaView } from './components/ArenaView';
import { ResultsView } from './components/ResultsView';

type View = 'landing' | 'challenges' | 'leaderboard' | 'dashboard' | 'arena' | 'results';

const DEFAULT_STATS: PlatformStats = {
  totalQuestions: 30,
  totalTestCases: 300,
  supportedLanguages: 4,
  categoriesCount: 10,
  engines: {
    c: 'GCC 12 (Native Sandbox)',
    cpp: 'G++ 12 (Native Sandbox)',
    python: 'Python 3.11 (Native Sandbox)',
    java: 'Java 17 VM Sandbox',
  },
};

function CodeArenaApp() {
  const [view, setView] = useState<View>('landing');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [stats, setStats] = useState<PlatformStats>(DEFAULT_STATS);
  const [allQuestions, setAllQuestions] = useState<ClientQuestion[]>([]);
  const [demoLeaderboard, setDemoLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  const [profile, setProfile] = useState<UserProfile>(loadGuestProfile);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [recentSubmissions, setRecentSubmissions] = useState<
    {
      questionTitle: string;
      language: Language;
      difficulty: string;
      accuracy: number;
      status: string;
      scoreEarned: number;
      createdAt: string;
    }[]
  >([]);

  const [showSetup, setShowSetup] = useState(false);
  const [setupPreset, setSetupPreset] = useState<{
    language?: Language;
    difficulty?: Difficulty;
    category?: Category | 'All Categories';
  }>({});

  const [activeConfig, setActiveConfig] = useState<HackathonConfig | null>(null);
  const [activeQuestions, setActiveQuestions] = useState<ClientQuestion[]>([]);
  const [latestSession, setLatestSession] = useState<SessionSummary | null>(null);
  const [latestAutoSubmitted, setLatestAutoSubmitted] = useState(false);
  const [authToast, setAuthToast] = useState<string | null>(null);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load questions, stats, and baseline demo leaderboard from server API
  useEffect(() => {
    Promise.all([
      fetch('/api/stats').then((r) => r.json()).catch(() => null),
      fetch('/api/questions').then((r) => r.json()).catch(() => null),
      fetch('/api/demo-leaderboard').then((r) => r.json()).catch(() => null),
    ]).then(([st, qs, lb]) => {
      if (st?.totalQuestions) setStats(st as PlatformStats);
      if (Array.isArray(qs?.questions)) setAllQuestions(qs.questions as ClientQuestion[]);
      if (Array.isArray(lb?.entries)) setDemoLeaderboard(lb.entries as LeaderboardEntry[]);
    });
  }, []);

  // Sync live leaderboard with Firestore + demo baseline
  const refreshLeaderboard = useCallback(async () => {
    const merged = await loadLeaderboard(demoLeaderboard);
    setLeaderboard(merged);
  }, [demoLeaderboard]);

  useEffect(() => {
    if (!authReady) return;
    refreshLeaderboard();
  }, [authReady, user, refreshLeaderboard]);

  // Load user dashboard data when auth state settles
  const refreshDashboard = useCallback(async () => {
    if (!authReady) return;
    try {
      const data = await loadUserDashboardData(user);
      setProfile(data.profile);
      setSessions(data.sessions);
      setRecentSubmissions(data.recentSubmissions);
    } catch (err) {
      console.error('Failed loading dashboard:', err);
    }
  }, [authReady, user]);

  useEffect(() => {
    refreshDashboard();
  }, [refreshDashboard]);

  const showToast = (msg: string) => {
    setAuthToast(msg);
    setTimeout(() => setAuthToast(null), 3500);
  };

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in! Your hackathon results and leaderboard rank now sync to the cloud.');
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      showToast('Sign-in was cancelled or blocked by the browser popup settings.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Signed out.');
  };

  const openSetup = (preset?: {
    language?: Language;
    difficulty?: Difficulty;
    category?: Category | 'All Categories';
  }) => {
    setSetupPreset(preset ?? {});
    setShowSetup(true);
  };

  const handleStartConfig = (config: HackathonConfig) => {
    let pool = allQuestions.filter((q) => q.difficulty === config.difficulty);
    if (config.category !== 'All Categories') {
      const catMatch = pool.filter((q) => q.category === config.category);
      pool = catMatch.length > 0 ? catMatch : allQuestions.filter((q) => q.category === config.category);
    }
    const selected = pool.slice(0, Math.max(1, config.questionCount));
    if (selected.length === 0) {
      showToast('Loading challenge bank, please try again in a moment.');
      return;
    }
    setActiveConfig(config);
    setActiveQuestions(selected);
    setShowSetup(false);
    setView('arena');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSolveSingle = (question: ClientQuestion) => {
    setActiveConfig({
      language: profile.favoriteLanguage || 'python',
      difficulty: question.difficulty,
      category: question.category,
      durationMinutes: question.difficulty === 'easy' ? 15 : question.difficulty === 'medium' ? 25 : 40,
      questionCount: 1,
    });
    setActiveQuestions([question]);
    setView('arena');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRecordSubmission = useCallback(
    async (result: SubmissionResult) => {
      try {
        await saveSubmissionRecord(user, result);
      } catch (err) {
        console.error('Failed saving submission:', err);
      }
    },
    [user]
  );

  const handleFinishHackathon = useCallback(
    async ({
      results,
      timeTakenSeconds,
      autoSubmitted,
    }: {
      results: Record<string, SubmissionResult>;
      timeTakenSeconds: number;
      autoSubmitted: boolean;
    }) => {
      if (!activeConfig) return;
      const submittedList = activeQuestions
        .map((q) => results[q.id])
        .filter((r): r is SubmissionResult => Boolean(r));

      const totalQuestions = activeQuestions.length;
      const attemptedCount = submittedList.length;
      const correctCount = submittedList.filter((r) => r.status === 'Accepted').length;
      const wrongCount = attemptedCount - correctCount;

      const totalTests = activeQuestions.reduce((acc, q) => acc + q.totalTestCases, 0);
      const passedTests = submittedList.reduce((acc, r) => acc + r.passedCount, 0);
      const overallAccuracy = totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : 0;

      const totalScore = submittedList.reduce((acc, r) => acc + r.scoreEarned, 0);
      const bonusScore = submittedList.reduce((acc, r) => acc + r.bonusScore, 0);

      const session: SessionSummary = {
        sessionId: `ses-${Date.now()}`,
        userId: user?.uid || 'guest',
        language: activeConfig.language,
        difficulty: activeConfig.difficulty,
        category: activeConfig.category,
        durationMinutes: activeConfig.durationMinutes,
        timeTakenSeconds,
        totalQuestions,
        attemptedCount,
        correctCount,
        wrongCount,
        overallAccuracy,
        totalScore,
        bonusScore,
        performanceRating: getPerformanceRating(overallAccuracy),
        completedAt: new Date().toISOString(),
        questionResults: submittedList,
      };

      setLatestSession(session);
      setLatestAutoSubmitted(autoSubmitted);
      setView('results');
      window.scrollTo({ top: 0, behavior: 'smooth' });

      try {
        const nextProfile = await saveCompletedSession(user, session);
        setProfile(nextProfile);
        await Promise.all([refreshDashboard(), refreshLeaderboard()]);
      } catch (err) {
        console.error('Failed saving hackathon session:', err);
      }
    },
    [activeConfig, activeQuestions, user, refreshDashboard, refreshLeaderboard]
  );

  const userRank = useMemo(() => {
    if (!user) return null;
    const idx = leaderboard.findIndex((e) => e.userId === user.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [leaderboard, user]);

  const questionTitles = useMemo(() => {
    const map: Record<string, string> = {};
    for (const q of activeQuestions) map[q.id] = q.title;
    return map;
  }, [activeQuestions]);

  return (
    <div className="min-h-screen bg-[#050811] text-[#e6ecf8] flex flex-col">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-[65px] bg-[#050811]/90 backdrop-blur-xl border-b border-white/[0.08]">
        <div className="max-w-[1600px] h-full mx-auto px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            onClick={() => setView('landing')}
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            CODE ARENA
          </button>

          {/* Zone 2: 4 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9fb0cc]">
            {(
              [
                { id: 'landing', label: 'Arena' },
                { id: 'challenges', label: 'Challenges' },
                { id: 'leaderboard', label: 'Leaderboard' },
                { id: 'dashboard', label: 'Dashboard' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  view === item.id
                    ? 'border-[#38bdf8] text-white'
                    : 'border-transparent hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              onClick={() => openSetup()}
              className="px-4 py-2 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Start Hackathon
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Nav Strip */}
      <nav className="md:hidden flex items-center justify-around border-b border-white/[0.07] bg-[#070b15] px-2 py-2 text-xs font-medium text-[#9fb0cc]">
        {(
          [
            { id: 'landing', label: 'Arena' },
            { id: 'challenges', label: 'Challenges' },
            { id: 'leaderboard', label: 'Leaderboard' },
            { id: 'dashboard', label: 'Dashboard' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            onClick={() => setView(item.id)}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap ${
              view === item.id ? 'bg-white/[0.08] text-white' : 'hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {authToast && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm px-4 py-3 rounded-xl bg-[#0c1324] border border-sky-500/35 text-xs text-white shadow-2xl">
          {authToast}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {view === 'landing' && (
          <LandingView
            stats={stats}
            leaderboard={leaderboard}
            onStartHackathon={openSetup}
            onExploreChallenges={() => setView('challenges')}
            onViewLeaderboard={() => setView('leaderboard')}
          />
        )}

        {view === 'challenges' && (
          <ChallengesView
            questions={allQuestions}
            onSolveQuestion={handleSolveSingle}
          />
        )}

        {view === 'leaderboard' && (
          <LeaderboardView entries={leaderboard} currentUserId={user?.uid} />
        )}

        {view === 'dashboard' && (
          <DashboardView
            user={user}
            profile={profile}
            sessions={sessions}
            recentSubmissions={recentSubmissions}
            rank={userRank}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onStartHackathon={() => openSetup()}
          />
        )}

        {view === 'arena' && activeConfig && activeQuestions.length > 0 && (
          <ArenaView
            config={activeConfig}
            questions={activeQuestions}
            onRecordSubmission={handleRecordSubmission}
            onFinishHackathon={handleFinishHackathon}
            onExit={() => setView('landing')}
          />
        )}

        {view === 'results' && latestSession && (
          <ResultsView
            session={latestSession}
            questionTitles={questionTitles}
            autoSubmitted={latestAutoSubmitted}
            onRetry={() => openSetup()}
            onViewDashboard={() => setView('dashboard')}
            onViewLeaderboard={() => setView('leaderboard')}
          />
        )}
      </main>

      {/* Quiet Footer */}
      {view !== 'arena' && (
        <footer className="border-t border-white/[0.06] bg-[#04070e]">
          <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#64748b]">
            <div>
              <span className="font-display font-bold text-[#dce4f5]">CODE ARENA</span>
              <span className="mx-2">·</span>
              <span>Think. Code. Compete. Conquer.</span>
            </div>
            <div className="flex items-center gap-6">
              <button onClick={() => setView('challenges')} className="hover:text-white transition-colors">
                Challenges
              </button>
              <button onClick={() => setView('leaderboard')} className="hover:text-white transition-colors">
                Leaderboard
              </button>
              <button onClick={() => setView('dashboard')} className="hover:text-white transition-colors">
                Dashboard
              </button>
            </div>
          </div>
        </footer>
      )}

      {showSetup && (
        <SetupModal
          initialLanguage={setupPreset.language || profile.favoriteLanguage || 'python'}
          initialDifficulty={setupPreset.difficulty || 'easy'}
          initialCategory={setupPreset.category || 'All Categories'}
          onClose={() => setShowSetup(false)}
          onStart={handleStartConfig}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CodeArenaApp />
    </ErrorBoundary>
  );
}
