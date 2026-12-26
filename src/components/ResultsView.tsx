import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CheckCircle2, ChevronDown, ChevronUp, RotateCcw, XCircle } from 'lucide-react';
import {
  DIFFICULTY_META,
  LANGUAGE_META,
  type SessionSummary,
  type SubmissionResult,
} from '../types';
import { AccuracyBar, AccuracyRing } from './AccuracyRing';
import { WrongAnswerReview } from './WrongAnswerReview';
import { formatDuration } from '../services/storage';

interface ResultsViewProps {
  session: SessionSummary;
  questionTitles: Record<string, string>;
  autoSubmitted: boolean;
  onRetry: () => void;
  onViewDashboard: () => void;
  onViewLeaderboard: () => void;
}

export function ResultsView({
  session,
  autoSubmitted,
  onRetry,
  onViewDashboard,
  onViewLeaderboard,
}: ResultsViewProps) {
  const results: SubmissionResult[] = session.questionResults ?? [];
  const failedResults = results.filter((r) => r.status !== 'Accepted' && r.explanation);
  const [expandedId, setExpandedId] = useState<string | null>(
    failedResults[0]?.questionId ?? null
  );

  const chartData = results.map((r, i) => ({
    name: `Q${i + 1}`,
    title: r.questionTitle,
    accuracy: r.accuracy,
    score: r.scoreEarned,
  }));

  return (
    <div className="max-w-6xl mx-auto px-6 py-12 space-y-10">
      {/* Header Summary */}
      <div className="rounded-2xl bg-[#0b1120] border border-white/[0.08] p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="flex flex-col sm:flex-row sm:items-center gap-7">
            <AccuracyRing accuracy={session.overallAccuracy} size={136} strokeWidth={11} label="Overall" />
            <div>
              <p className="text-xs font-medium text-sky-400 mb-1.5">
                {autoSubmitted ? 'Time Expired — Auto-Submitted' : 'Hackathon Completed'}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
                {session.performanceRating} Performance
              </h1>
              <p className="text-sm text-[#8b9bb8] mt-2">
                {LANGUAGE_META[session.language].name} · {DIFFICULTY_META[session.difficulty].label} · {session.category} · Completed in {formatDuration(session.timeTakenSeconds)}
              </p>
              <div className="mt-4 max-w-sm">
                <AccuracyBar accuracy={session.overallAccuracy} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={onViewLeaderboard}
              className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Leaderboard
            </button>
            <button
              onClick={onViewDashboard}
              className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Dashboard
            </button>
            <button
              onClick={onRetry}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6] hover:from-[#2563eb] hover:to-[#7c3aed] text-white text-xs font-semibold transition-all whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Hackathon
            </button>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mt-8 pt-8 border-t border-white/[0.08]">
          {[
            { label: 'Attempted', value: `${session.attemptedCount}/${session.totalQuestions}`, cls: 'text-white' },
            { label: 'Correct', value: `${session.correctCount}`, cls: 'text-emerald-400' },
            { label: 'Wrong / Partial', value: `${session.wrongCount}`, cls: 'text-rose-400' },
            { label: 'Accuracy', value: `${session.overallAccuracy}%`, cls: 'text-sky-400' },
            { label: 'Total Score', value: `${session.totalScore} pts`, cls: 'text-violet-300' },
            { label: 'Speed Bonus', value: `+${session.bonusScore} pts`, cls: 'text-amber-300' },
          ].map((m) => (
            <div key={m.label} className="p-4 rounded-xl bg-[#070d1b] border border-white/[0.06]">
              <div className="text-[11px] text-[#64748b]">{m.label}</div>
              <div className={`font-display text-2xl font-bold tabular-nums mt-1 ${m.cls}`}>{m.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Accuracy Chart */}
      {chartData.length > 0 && (
        <div className="rounded-2xl bg-[#0b1120] border border-white/[0.08] p-6">
          <h2 className="font-display text-lg font-bold text-white mb-1">Question-Wise Accuracy</h2>
          <p className="text-xs text-[#8b9bb8] mb-5">Percentage of test cases passed for each submitted problem.</p>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 12 }} />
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
                <Bar dataKey="accuracy" radius={[8, 8, 0, 0]} maxBarSize={56}>
                  {chartData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={
                        entry.accuracy === 100
                          ? '#34d399'
                          : entry.accuracy >= 60
                            ? '#38bdf8'
                            : entry.accuracy > 0
                              ? '#fbbf24'
                              : '#fb7185'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Question-Wise Report Table */}
      <div className="rounded-2xl bg-[#0b1120] border border-white/[0.08] overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.07]">
          <h2 className="font-display text-lg font-bold text-white">Question-Wise Performance Report</h2>
        </div>
        {results.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#8b9bb8]">
            No questions were submitted during this session. Try again and hit Submit Code to record accuracy!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] text-[#64748b]">
                  <th className="py-3 px-5 font-medium">Question</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Tests Passed</th>
                  <th className="py-3 px-4 font-medium text-right">Accuracy</th>
                  <th className="py-3 px-4 font-medium text-right">Runtime</th>
                  <th className="py-3 px-5 font-medium text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-sm">
                {results.map((r) => (
                  <tr key={r.questionId} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-white">{r.questionTitle}</div>
                      <div className="text-[11px] text-[#64748b]">{r.category}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          r.status === 'Accepted'
                            ? 'text-emerald-400'
                            : r.status === 'Partial Answer'
                              ? 'text-amber-400'
                              : 'text-rose-400'
                        }`}
                      >
                        {r.status === 'Accepted' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" />
                        )}
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[#cbd5e1]">
                      {r.passedCount}/{r.totalCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-sky-400">
                      {r.accuracy}%
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[#8b9bb8]">
                      {r.executionTimeMs}ms
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold tabular-nums text-white">
                      {r.scoreEarned} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Separate Detailed Wrong Answer Reviews for EVERY failed/partial question */}
      {failedResults.length > 0 && (
        <div className="space-y-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              Detailed Wrong Answer Reviews ({failedResults.length})
            </h2>
            <p className="text-sm text-[#8b9bb8] mt-1">
              Review every incorrect or partial submission below with beginner-friendly diagnostics, concepts, step-by-step logic, and corrected solutions.
            </p>
          </div>

          <div className="space-y-4">
            {failedResults.map((r) => {
              const isOpen = expandedId === r.questionId;
              return (
                <div key={r.questionId} className="space-y-3">
                  <button
                    onClick={() => setExpandedId(isOpen ? null : r.questionId)}
                    className="w-full px-5 py-4 rounded-2xl bg-[#0b1120] border border-rose-500/25 hover:border-rose-500/45 flex items-center justify-between gap-4 text-left transition-colors"
                  >
                    <div>
                      <div className="font-display text-base font-bold text-white">{r.questionTitle}</div>
                      <div className="text-xs text-[#8b9bb8] mt-0.5 tabular-nums">
                        {r.status} · {r.passedCount}/{r.totalCount} tests passed ({r.accuracy}% accuracy)
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300 whitespace-nowrap shrink-0">
                      {isOpen ? 'Hide Review' : 'View Explanation'}
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>
                  {isOpen && r.explanation && <WrongAnswerReview explanation={r.explanation} />}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {failedResults.length === 0 && results.length > 0 && (
        <div className="rounded-2xl bg-emerald-500/[0.08] border border-emerald-500/25 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-bold text-emerald-300">Clean Sweep — 100% Accuracy</h3>
            <p className="text-sm text-emerald-100/80 mt-0.5">
              Every submitted challenge passed all 10 automated test cases. Try the next difficulty tier!
            </p>
          </div>
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#050811] text-xs font-bold transition-colors whitespace-nowrap shrink-0"
          >
            Next Challenge <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
