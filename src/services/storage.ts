import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AchievementBadge,
  Language,
  LeaderboardEntry,
  SessionSummary,
  SubmissionResult,
  UserProfile,
} from '../types';

const LOCAL_SESSIONS_KEY = 'codearena_guest_sessions_v1';
const LOCAL_SUBMISSIONS_KEY = 'codearena_guest_submissions_v1';
const LOCAL_PROFILE_KEY = 'codearena_guest_profile_v1';

function safeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampStr(v: string, max: number): string {
  return (v || '').slice(0, max);
}

function clampNum(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const baseProfile: UserProfile = {
      userId: user.uid,
      displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Arena Coder', 64),
      email: clampStr(user.email || 'user@example.com', 180),
      avatarUrl: clampStr(user.photoURL || '', 500),
      totalPoints: 0,
      hackathonsParticipated: 0,
      problemsSolved: 0,
      highestAccuracy: 0,
      avgAccuracy: 0,
      totalSubmissions: 0,
      bestTimeSeconds: 0,
      favoriteLanguage: 'python',
    };
    const payload = {
      ...baseProfile,
      ...(baseProfile.avatarUrl ? {} : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (!payload.avatarUrl) delete payload.avatarUrl;
    await setDoc(ref, payload);
    return baseProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadLeaderboard(demoEntries: LeaderboardEntry[]): Promise<LeaderboardEntry[]> {
  let remote: LeaderboardEntry[] = [];
  try {
    const q = query(
      collection(db, 'leaderboard'),
      orderBy('totalPoints', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    remote = snap.docs.map((d) => d.data() as LeaderboardEntry);
  } catch (err) {
    // Non-fatal on unauthenticated/offline environments; fall back gracefully to demo + remote
    console.warn('Leaderboard fetch skipped:', err);
  }

  const byId = new Map<string, LeaderboardEntry>();
  for (const d of demoEntries) byId.set(d.userId, d);
  for (const r of remote) byId.set(r.userId, { ...r, isDemo: false });

  return Array.from(byId.values()).sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.avgAccuracy !== a.avgAccuracy) return b.avgAccuracy - a.avgAccuracy;
    return (a.bestTimeSeconds || 99999) - (b.bestTimeSeconds || 99999);
  });
}

export async function saveSubmissionRecord(
  user: User | null,
  result: SubmissionResult
): Promise<void> {
  const submissionId = safeId('sub');

  if (!user) {
    try {
      const existing = loadGuestSubmissions();
      const updated = [result, ...existing].slice(0, 50);
      localStorage.setItem(LOCAL_SUBMISSIONS_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
    return;
  }

  const colPath = `users/${user.uid}/submissions`;
  try {
    await ensureUserProfile(user);
    const firstFail = result.testResults.find((t) => !t.passed);
    const subDoc = {
      submissionId,
      userId: user.uid,
      questionId: clampStr(result.questionId, 80),
      questionTitle: clampStr(result.questionTitle, 160),
      language: result.language,
      difficulty: result.difficulty,
      category: clampStr(result.category, 80),
      code: clampStr(result.submittedCode, 20000),
      passedCount: clampNum(result.passedCount, 0, 100),
      totalCount: clampNum(result.totalCount, 1, 100),
      accuracy: clampNum(result.accuracy, 0, 100),
      status: clampStr(result.status, 60),
      executionTimeMs: clampNum(result.executionTimeMs, 0, 60000),
      scoreEarned: clampNum(result.scoreEarned, 0, 500),
      actualOutput: clampStr(firstFail?.actualOutput || result.compileError || 'Accepted', 4000),
      expectedOutput: clampStr(firstFail?.expectedOutput || 'Accepted', 4000),
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, colPath, submissionId), subDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${colPath}/${submissionId}`);
  }
}

export async function saveCompletedSession(
  user: User | null,
  session: SessionSummary
): Promise<UserProfile> {
  if (!user) {
    const prev = loadGuestProfile();
    const totalSubs = prev.totalSubmissions + session.attemptedCount;
    const weightedAcc =
      totalSubs > 0
        ? Math.round(
            (prev.avgAccuracy * prev.totalSubmissions +
              session.overallAccuracy * Math.max(1, session.attemptedCount)) /
              (prev.totalSubmissions + Math.max(1, session.attemptedCount))
          )
        : session.overallAccuracy;
    const nextProfile: UserProfile = {
      ...prev,
      totalPoints: prev.totalPoints + session.totalScore,
      hackathonsParticipated: prev.hackathonsParticipated + 1,
      problemsSolved: prev.problemsSolved + session.correctCount,
      highestAccuracy: Math.max(prev.highestAccuracy, session.overallAccuracy),
      avgAccuracy: clampNum(weightedAcc, 0, 100),
      totalSubmissions: totalSubs,
      bestTimeSeconds:
        prev.bestTimeSeconds === 0
          ? session.timeTakenSeconds
          : Math.min(prev.bestTimeSeconds, session.timeTakenSeconds),
      favoriteLanguage: session.language,
    };
    try {
      const existing = loadGuestSessions();
      localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify([session, ...existing].slice(0, 30)));
      localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(nextProfile));
    } catch {
      // ignore storage quota errors
    }
    return nextProfile;
  }

  const userPath = `users/${user.uid}`;
  const sessionId = safeId('ses');
  try {
    const prev = await ensureUserProfile(user);
    const totalCount = prev.hackathonsParticipated + 1;
    const newAvgAccuracy = Math.round(
      (prev.avgAccuracy * prev.hackathonsParticipated + session.overallAccuracy) / totalCount
    );
    const bestTime =
      prev.bestTimeSeconds === 0
        ? session.timeTakenSeconds
        : Math.min(prev.bestTimeSeconds, session.timeTakenSeconds);

    const updatedProfile: UserProfile = {
      userId: user.uid,
      displayName: clampStr(prev.displayName || user.displayName || 'Arena Coder', 64),
      email: clampStr(prev.email || user.email || 'user@example.com', 180),
      avatarUrl: clampStr(prev.avatarUrl || user.photoURL || '', 500),
      totalPoints: clampNum(prev.totalPoints + session.totalScore, 0, 1000000),
      hackathonsParticipated: clampNum(totalCount, 0, 100000),
      problemsSolved: clampNum(prev.problemsSolved + session.correctCount, 0, 100000),
      highestAccuracy: clampNum(Math.max(prev.highestAccuracy, session.overallAccuracy), 0, 100),
      avgAccuracy: clampNum(newAvgAccuracy, 0, 100),
      totalSubmissions: clampNum(prev.totalSubmissions + session.attemptedCount, 0, 1000000),
      bestTimeSeconds: clampNum(bestTime, 0, 86400),
      favoriteLanguage: session.language,
    };

    // 1. Update private user profile
    const userPayload: Record<string, unknown> = {
      displayName: updatedProfile.displayName,
      totalPoints: updatedProfile.totalPoints,
      hackathonsParticipated: updatedProfile.hackathonsParticipated,
      problemsSolved: updatedProfile.problemsSolved,
      highestAccuracy: updatedProfile.highestAccuracy,
      avgAccuracy: updatedProfile.avgAccuracy,
      totalSubmissions: updatedProfile.totalSubmissions,
      bestTimeSeconds: updatedProfile.bestTimeSeconds,
      favoriteLanguage: updatedProfile.favoriteLanguage,
      updatedAt: serverTimestamp(),
    };
    if (updatedProfile.avatarUrl) userPayload.avatarUrl = updatedProfile.avatarUrl;
    await setDoc(doc(db, 'users', user.uid), userPayload, { merge: true });

    // 2. Save immutable session record
    await setDoc(doc(db, 'users', user.uid, 'sessions', sessionId), {
      sessionId,
      userId: user.uid,
      language: session.language,
      difficulty: session.difficulty,
      category: clampStr(session.category, 80),
      durationMinutes: clampNum(session.durationMinutes, 1, 240),
      timeTakenSeconds: clampNum(session.timeTakenSeconds, 0, 86400),
      totalQuestions: clampNum(session.totalQuestions, 1, 50),
      attemptedCount: clampNum(session.attemptedCount, 0, 50),
      correctCount: clampNum(session.correctCount, 0, 50),
      wrongCount: clampNum(session.wrongCount, 0, 50),
      overallAccuracy: clampNum(session.overallAccuracy, 0, 100),
      totalScore: clampNum(session.totalScore, 0, 5000),
      bonusScore: clampNum(session.bonusScore, 0, 1000),
      performanceRating: clampStr(session.performanceRating, 40),
      completedAt: serverTimestamp(),
    });

    // 3. Sync public non-PII leaderboard entry
    const lbPayload: Record<string, unknown> = {
      userId: user.uid,
      displayName: updatedProfile.displayName,
      totalPoints: updatedProfile.totalPoints,
      avgAccuracy: updatedProfile.avgAccuracy,
      highestAccuracy: updatedProfile.highestAccuracy,
      problemsSolved: updatedProfile.problemsSolved,
      hackathonsCount: updatedProfile.hackathonsParticipated,
      bestTimeSeconds: updatedProfile.bestTimeSeconds,
      favoriteLanguage: updatedProfile.favoriteLanguage,
      updatedAt: serverTimestamp(),
    };
    if (updatedProfile.avatarUrl) lbPayload.avatarUrl = updatedProfile.avatarUrl;
    await setDoc(doc(db, 'leaderboard', user.uid), lbPayload);

    return updatedProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }
}

export async function loadUserDashboardData(user: User | null): Promise<{
  profile: UserProfile;
  sessions: SessionSummary[];
  recentSubmissions: {
    questionTitle: string;
    language: Language;
    difficulty: string;
    accuracy: number;
    status: string;
    scoreEarned: number;
    createdAt: string;
  }[];
}> {
  if (!user) {
    const subs = loadGuestSubmissions();
    return {
      profile: loadGuestProfile(),
      sessions: loadGuestSessions(),
      recentSubmissions: subs.map((s) => ({
        questionTitle: s.questionTitle,
        language: s.language,
        difficulty: s.difficulty,
        accuracy: s.accuracy,
        status: s.status,
        scoreEarned: s.scoreEarned,
        createdAt: s.submittedAt,
      })),
    };
  }

  const profile = await ensureUserProfile(user);
  let sessions: SessionSummary[] = [];
  let recentSubmissions: {
    questionTitle: string;
    language: Language;
    difficulty: string;
    accuracy: number;
    status: string;
    scoreEarned: number;
    createdAt: string;
  }[] = [];

  try {
    const sq = query(
      collection(db, 'users', user.uid, 'sessions'),
      where('userId', '==', user.uid),
      limit(30)
    );
    const sSnap = await getDocs(sq);
    sessions = sSnap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.completedAt?.toDate ? data.completedAt.toDate().toISOString() : new Date().toISOString();
        return {
          ...(data as SessionSummary),
          completedAt: ts,
        };
      })
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/sessions`);
  }

  try {
    const subq = query(
      collection(db, 'users', user.uid, 'submissions'),
      where('userId', '==', user.uid),
      limit(30)
    );
    const subSnap = await getDocs(subq);
    recentSubmissions = subSnap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString();
        return {
          questionTitle: data.questionTitle,
          language: data.language,
          difficulty: data.difficulty,
          accuracy: data.accuracy,
          status: data.status,
          scoreEarned: data.scoreEarned,
          createdAt: ts,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/submissions`);
  }

  return { profile, sessions, recentSubmissions };
}

export function loadGuestProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (raw) return JSON.parse(raw) as UserProfile;
  } catch {
    // ignore
  }
  return {
    userId: 'guest',
    displayName: 'Guest Competitor',
    email: 'Sign in with Google to sync',
    totalPoints: 0,
    hackathonsParticipated: 0,
    problemsSolved: 0,
    highestAccuracy: 0,
    avgAccuracy: 0,
    totalSubmissions: 0,
    bestTimeSeconds: 0,
    favoriteLanguage: 'python',
  };
}

export function loadGuestSessions(): SessionSummary[] {
  try {
    const raw = localStorage.getItem(LOCAL_SESSIONS_KEY);
    if (raw) return JSON.parse(raw) as SessionSummary[];
  } catch {
    // ignore
  }
  return [];
}

export function loadGuestSubmissions(): SubmissionResult[] {
  try {
    const raw = localStorage.getItem(LOCAL_SUBMISSIONS_KEY);
    if (raw) return JSON.parse(raw) as SubmissionResult[];
  } catch {
    // ignore
  }
  return [];
}

export function computeBadges(profile: UserProfile, sessions: SessionSummary[], rank: number | null): AchievementBadge[] {
  const langs = new Set(sessions.map((s) => s.language));
  const solvedHard = sessions.some((s) => s.difficulty === 'hard' && s.correctCount > 0);
  const fastWin = sessions.some((s) => s.bonusScore >= 5 && s.overallAccuracy >= 80);

  return [
    {
      id: 'first-blood',
      title: 'First Blood',
      description: 'Complete your first hackathon session.',
      requirement: '1 hackathon completed',
      earned: profile.hackathonsParticipated >= 1,
    },
    {
      id: 'sharpshooter',
      title: 'Perfect 100%',
      description: 'Achieve 100% accuracy in a challenge session.',
      requirement: '100% accuracy achieved',
      earned: profile.highestAccuracy >= 100,
    },
    {
      id: 'speed-demon',
      title: 'Speed Demon',
      description: 'Earn speed bonus points with high accuracy.',
      requirement: 'Fast solve bonus >= 5 pts',
      earned: fastWin,
    },
    {
      id: 'polyglot',
      title: 'Polyglot Coder',
      description: 'Compete using at least 2 programming languages.',
      requirement: '2+ languages attempted',
      earned: langs.size >= 2,
    },
    {
      id: 'hard-conqueror',
      title: 'Hard Conqueror',
      description: 'Solve a Hard-difficulty algorithmic problem.',
      requirement: '1+ Hard problem solved',
      earned: solvedHard,
    },
    {
      id: 'top-five',
      title: 'Arena Contender',
      description: 'Reach Top 5 on the global CODE ARENA leaderboard.',
      requirement: 'Leaderboard rank <= 5',
      earned: rank !== null && rank <= 5 && profile.totalPoints > 0,
    },
  ];
}

export function getPerformanceRating(accuracy: number): string {
  if (accuracy >= 95) return 'Grandmaster';
  if (accuracy >= 85) return 'Master';
  if (accuracy >= 70) return 'Expert';
  if (accuracy >= 50) return 'Competitor';
  return 'Rising Coder';
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
