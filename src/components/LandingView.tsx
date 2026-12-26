import { useState } from 'react';
import { ArrowRight, Code2, Trophy } from 'lucide-react';
import {
  ALL_CATEGORIES,
  DIFFICULTY_META,
  LANGUAGE_META,
  type Category,
  type Difficulty,
  type Language,
  type LeaderboardEntry,
  type PlatformStats,
} from '../types';
import { formatDuration } from '../services/storage';

const HERO_IMAGE = '/src/assets/images/hero_arena_stage_1798290381772.jpg';

interface LandingViewProps {
  stats: PlatformStats;
  leaderboard: LeaderboardEntry[];
  onStartHackathon: (preset?: { language?: Language; difficulty?: Difficulty; category?: Category | 'All Categories' }) => void;
  onExploreChallenges: () => void;
  onViewLeaderboard: () => void;
}

export function LandingView({
  stats,
  leaderboard,
  onStartHackathon,
  onExploreChallenges,
  onViewLeaderboard,
}: LandingViewProps) {
  const [heroErr, setHeroErr] = useState(false);
  const [langImgErr, setLangImgErr] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-24 pb-24">
      {/* Hero Section */}
      <section className="relative min-h-[580px] flex items-center overflow-hidden border-b border-white/[0.06]">
        {!heroErr ? (
          <img
            src={HERO_IMAGE}
            alt="CODE ARENA futuristic dark architectural competition stage"
            referrerPolicy="no-referrer"
            onError={() => setHeroErr(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#060a16] via-[#0b1530] to-[#120e29]" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#050811]/95 via-[#050811]/80 to-[#050811]/35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#050811] via-transparent to-transparent"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-6 py-24">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-sky-400 mb-4 tracking-wide">
              Think. Code. Compete. Conquer.
            </p>
            <h1 className="font-display font-bold text-white tracking-tight leading-[1.05] mb-6" style={{ fontSize: 'clamp(2.5rem, 5vw, 4.25rem)', textWrap: 'balance' }}>
              CODE ARENA — The Ultimate Coding Hackathon
            </h1>
            <p className="text-base sm:text-lg text-[#b3c0d8] leading-relaxed max-w-xl mb-9">
              Compete in timed programming battles across C, C++, Python, and Java with isolated code execution, real-time accuracy rings, and detailed step-by-step wrong-answer reviews.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                onClick={() => onStartHackathon()}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6] hover:from-[#2563eb] hover:to-[#7c3aed] text-white font-semibold text-sm transition-all whitespace-nowrap shrink-0"
              >
                Start Hackathon
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={onExploreChallenges}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.12] text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                Explore Challenges
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Statistics */}
      <section className="max-w-7xl mx-auto px-6 -mt-12">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/[0.08] rounded-2xl overflow-hidden border border-white/[0.08]">
          {[
            { label: 'Curated Problems', value: `${stats.totalQuestions}`, sub: 'Easy, Medium & Hard' },
            { label: 'Automated Test Cases', value: `${stats.totalTestCases}`, sub: '10 tests per problem' },
            { label: 'Supported Languages', value: `${stats.supportedLanguages}`, sub: 'C · C++ · Python · Java' },
            { label: 'Challenge Categories', value: `${stats.categoriesCount}`, sub: 'DSA to Real-World' },
          ].map((item) => (
            <div key={item.label} className="bg-[#0b1120] p-6">
              <div className="font-display text-3xl sm:text-4xl font-bold text-white tabular-nums">
                {item.value}
              </div>
              <div className="text-sm font-medium text-[#dce4f5] mt-1">{item.label}</div>
              <div className="text-xs text-[#64748b] mt-0.5">{item.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Supported Languages */}
      <section className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-3xl font-bold text-white tracking-tight">
              Choose Your Language
            </h2>
            <p className="text-sm text-[#8b9bb8] mt-2 max-w-xl">
              Every challenge ships with tailored starter code, isolated execution, and a verified reference solution across all four languages.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {(['c', 'cpp', 'python', 'java'] as Language[]).map((lang) => {
            const meta = LANGUAGE_META[lang];
            return (
              <button
                key={lang}
                onClick={() => onStartHackathon({ language: lang })}
                className="group text-left rounded-2xl bg-[#0b1120] border border-white/[0.08] hover:border-[#3b82f6]/50 overflow-hidden transition-all"
              >
                <div className="relative aspect-[4/3] bg-[#070b15] overflow-hidden">
                  {!langImgErr[lang] ? (
                    <img
                      src={meta.image}
                      alt={`${meta.name} programming language emblem`}
                      referrerPolicy="no-referrer"
                      onError={() => setLangImgErr((prev) => ({ ...prev, [lang]: true }))}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0b1530] to-[#1a1335]">
                      <Code2 className="w-10 h-10 text-sky-400" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b1120] via-transparent to-transparent" />
                </div>
                <div className="p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-white">{meta.name}</h3>
                    <span className="text-xs text-[#64748b] font-mono">{meta.extension}</span>
                  </div>
                  <p className="text-xs text-[#8b9bb8] mt-2 leading-relaxed">{meta.tagline}</p>
                  <div className="mt-4 text-xs font-semibold text-sky-400 inline-flex items-center gap-1 group-hover:gap-2 transition-all">
                    Compete in {meta.name} <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Difficulty Level Cards */}
      <section className="max-w-7xl mx-auto px-6">
        <div className="mb-10">
          <h2 className="font-display text-3xl font-bold text-white tracking-tight">
            Three Competitive Tiers
          </h2>
          <p className="text-sm text-[#8b9bb8] mt-2 max-w-xl">
            Base points scale with difficulty, plus automatic speed bonuses for fast 100%-accurate solutions.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(['easy', 'medium', 'hard'] as Difficulty[]).map((diff, idx) => {
            const meta = DIFFICULTY_META[diff];
            return (
              <div
                key={diff}
                className="rounded-2xl bg-[#0b1120]/90 border border-white/[0.08] p-7 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-4 mb-4">
                    <span className="text-xs font-mono text-[#64748b]">0{idx + 1}</span>
                    <span className={`text-xs font-mono font-semibold tabular-nums ${meta.colorClass}`}>
                      {meta.points} Points
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white">{meta.label}</h3>
                  <p className="text-sm text-[#8b9bb8] mt-3 leading-relaxed">{meta.subtitle}</p>
                </div>

                <div className="pt-6 mt-6 border-t border-white/[0.06] flex items-center justify-between gap-3">
                  <span className="text-xs text-[#64748b] tabular-nums">{meta.timeHint}</span>
                  <button
                    onClick={() => onStartHackathon({ difficulty: diff })}
                    className="text-xs font-semibold text-white hover:text-sky-400 inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                  >
                    Start {meta.label} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Leaderboard Preview + Categories Split */}
      <section className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Top 5 Leaderboard Preview */}
        <div className="lg:col-span-7">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-white tracking-tight inline-flex items-center gap-2.5">
                <Trophy className="w-5 h-5 text-amber-400" />
                Live Leaderboard
              </h2>
              <p className="text-xs text-[#8b9bb8] mt-1">Top competitors ranked by points, accuracy, and speed.</p>
            </div>
            <button
              onClick={onViewLeaderboard}
              className="text-xs font-semibold text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap shrink-0"
            >
              View All Rankings
            </button>
          </div>

          <div className="rounded-2xl bg-[#0b1120] border border-white/[0.08] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.07] text-[11px] text-[#64748b]">
                    <th className="py-3 px-4 font-medium">Rank</th>
                    <th className="py-3 px-4 font-medium">Participant</th>
                    <th className="py-3 px-4 font-medium text-right">Points</th>
                    <th className="py-3 px-4 font-medium text-right">Accuracy</th>
                    <th className="py-3 px-4 font-medium text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05] text-sm">
                  {leaderboard.slice(0, 5).map((entry, i) => (
                    <tr key={entry.userId} className="hover:bg-white/[0.025] transition-colors">
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#cbd5e1]">
                        #{i + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-white truncate max-w-[200px]">{entry.displayName}</div>
                        <div className="text-[11px] text-[#64748b]">
                          {LANGUAGE_META[entry.favoriteLanguage]?.name || 'Python'} · {entry.problemsSolved} solved
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-sky-400 tabular-nums">
                        {entry.totalPoints}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-emerald-400 tabular-nums">
                        {entry.avgAccuracy}%
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-[#8b9bb8] tabular-nums">
                        {formatDuration(entry.bestTimeSeconds)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* 10 Hackathon Categories */}
        <div className="lg:col-span-5">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-white tracking-tight">
              Hackathon Categories
            </h2>
            <p className="text-xs text-[#8b9bb8] mt-1">
              Click any topic to jump directly into targeted practice.
            </p>
          </div>
          <div className="rounded-2xl bg-[#0b1120] border border-white/[0.08] divide-y divide-white/[0.06]">
            {ALL_CATEGORIES.map((cat, idx) => (
              <button
                key={cat}
                onClick={() => onStartHackathon({ category: cat })}
                className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors group"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-mono text-[#475569] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-sm text-[#dce4f5] group-hover:text-white truncate">{cat}</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#475569] group-hover:text-sky-400 shrink-0 transition-colors" />
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
