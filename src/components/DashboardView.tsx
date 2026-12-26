import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, CheckCircle2, LogIn, LogOut, Play, XCircle } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  DIFFICULTY_META,
  LANGUAGE_META,
  type Language,
  type SessionSummary,
  type UserProfile,
} from '../types';
import { computeBadges, formatDuration } from '../services/storage';

interface DashboardViewProps {
  user: User | null;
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
  rank: number | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onStartHackathon: () => void;
}

export function DashboardView({
  user,
  profile,
  sessions,
  recentSubmissions,
  rank,
  onSignIn,
  onSignOut,
  onStartHackathon,
}: DashboardViewProps) {
  const badges = computeBadges(profile, sessions, rank);
  const earnedCount = badges.filter((b) => b.earned).length;

  const progressData = [...sessions]
    .reverse()
    .map((s, i) => ({
      session: `#${i + 1}`,
      accuracy: s.overallAccuracy,
      score: s.totalScore,
    }));

  return (
    <div className="max-w-7xl mx-auto px-6 py-12 space-y-10">
      {/* Profile Header */}
      <div className="rounded-2xl bg-[#0b1120] border border-white/[0.08] p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-5 min-w-0">
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-2xl object-cover border border-white/[0.12] shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#3b82f6] to-[#8b5cf6] flex items-center justify-center font-display text-2xl font-bold text-white shrink-0">
              {profile.displayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white truncate">
              {profile.displayName}
            </h1>
            <p className="text-xs text-[#8b9bb8] mt-1 truncate">
              {user ? `${profile.email} · Cloud synced` : 'Guest session · Saved locally in this browser'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {user ? (
            <button
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs font-semibold text-[#cbd5e1] transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          ) : (
            <button
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3b82f6] hover:bg-[#2563eb] text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign in with Google
            </button>
          )}
          <button
            onClick={onStartHackathon}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6] hover:from-[#2563eb] hover:to-[#7c3aed] text-xs font-semibold text-white transition-all whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            New Hackathon
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Current Rank', value: rank ? `#${rank}` : 'Unranked', cls: 'text-amber-400' },
          { label: 'Total Points', value: `${profile.totalPoints}`, cls: 'text-sky-400' },
          { label: 'Hackathons', value: `${profile.hackathonsParticipated}`, cls: 'text-white' },
          { label: 'Problems Solved', value: `${profile.problemsSolved}`, cls: 'text-emerald-400' },
          { label: 'Highest Accuracy', value: `${profile.highestAccuracy}%`, cls: 'text-violet-300' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl bg-[#0b1120] border border-white/[0.08] p-5">
            <div className="text-xs text-[#64748b]">{stat.label}</div>
            <div className={`font-display text-3xl font-bold tabular-nums mt-1.5 ${stat.cls}`}>
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {/* Progress History + Badges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-[#0b1120] border border-white/[0.08] p-6">
          <h2 className="font-display text-lg font-bold text-white mb-1">Accuracy Progress History</h2>
          <p className="text-xs text-[#8b9bb8] mb-5">Your overall accuracy trend across completed hackathons.</p>
          {progressData.length === 0 ? (
            <div className="h-[220px] flex flex-col items-center justify-center text-center gap-3">
              <p className="text-sm text-[#8b9bb8]">Complete your first hackathon to visualize your accuracy trend.</p>
              <button
                onClick={onStartHackathon}
                className="px-4 py-2 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-xs font-semibold text-white transition-colors"
              >
                Start First Hackathon
              </button>
            </div>
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={progressData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="accGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                  <XAxis dataKey="session" stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                  <YAxis domain={[0, 100]} stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 12 }} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1120',
                      border: '1px solid rgba(148,163,184,0.2)',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#e6ecf8',
                    }}
                  />
                  <Area type="monotone" dataKey="accuracy" stroke="#38bdf8" strokeWidth={2.5} fill="url(#accGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Achievement Badges */}
        <div className="lg:col-span-5 rounded-2xl bg-[#0b1120] border border-white/[0.08] p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h2 className="font-display text-lg font-bold text-white inline-flex items-center gap-2">
              <Award className="w-5 h-5 text-violet-400" />
              Achievement Badges
            </h2>
            <span className="text-xs font-mono text-[#8b9bb8] tabular-nums">
              {earnedCount}/{badges.length}
            </span>
          </div>
          <div className="space-y-3">
            {badges.map((b) => (
              <div
                key={b.id}
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                  b.earned
                    ? 'bg-violet-500/[0.08] border-violet-500/30'
                    : 'bg-[#070d1b] border-white/[0.05] opacity-60'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white">{b.title}</div>
                  <div className="text-[11px] text-[#8b9bb8] mt-0.5">{b.description}</div>
                </div>
                <span
                  className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                    b.earned ? 'text-emerald-400' : 'text-[#64748b]'
                  }`}
                >
                  {b.earned ? 'Earned' : 'Locked'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Previous Hackathon Results */}
      <div className="rounded-2xl bg-[#0b1120] border border-white/[0.08] overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.07]">
          <h2 className="font-display text-lg font-bold text-white">Previous Hackathon Results</h2>
        </div>
        {sessions.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#8b9bb8]">
            No completed hackathons yet. Start a challenge to build your track record!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] text-[#64748b]">
                  <th className="py-3 px-5 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Language</th>
                  <th className="py-3 px-4 font-medium">Difficulty</th>
                  <th className="py-3 px-4 font-medium text-right">Solved</th>
                  <th className="py-3 px-4 font-medium text-right">Accuracy</th>
                  <th className="py-3 px-4 font-medium text-right">Score</th>
                  <th className="py-3 px-5 font-medium text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-sm">
                {sessions.map((s) => (
                  <tr key={s.sessionId} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-5 font-medium text-white">{s.category}</td>
                    <td className="py-3.5 px-4 text-xs text-[#9fb0cc]">{LANGUAGE_META[s.language].name}</td>
                    <td className={`py-3.5 px-4 text-xs ${DIFFICULTY_META[s.difficulty].colorClass}`}>
                      {DIFFICULTY_META[s.difficulty].label}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[#cbd5e1]">
                      {s.correctCount}/{s.totalQuestions}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-sky-400">
                      {s.overallAccuracy}%
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-white">
                      {s.totalScore} pts
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-xs tabular-nums text-[#8b9bb8]">
                      {formatDuration(s.timeTakenSeconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Submissions */}
      {recentSubmissions.length > 0 && (
        <div className="rounded-2xl bg-[#0b1120] border border-white/[0.08] overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.07]">
            <h2 className="font-display text-lg font-bold text-white">Recent Submissions</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] text-[#64748b]">
                  <th className="py-3 px-5 font-medium">Problem</th>
                  <th className="py-3 px-4 font-medium">Language</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Accuracy</th>
                  <th className="py-3 px-5 font-medium text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-sm">
                {recentSubmissions.slice(0, 12).map((sub, i) => (
                  <tr key={i} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-5 font-medium text-white">{sub.questionTitle}</td>
                    <td className="py-3 px-4 text-xs text-[#9fb0cc]">{LANGUAGE_META[sub.language]?.name || sub.language}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          sub.status === 'Accepted' ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {sub.status === 'Accepted' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" />
                        )}
                        {sub.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-sky-400">{sub.accuracy}%</td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-white">{sub.scoreEarned}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
