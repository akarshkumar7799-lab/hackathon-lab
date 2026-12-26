import { useMemo, useState } from 'react';
import { Search, Trophy } from 'lucide-react';
import { LANGUAGE_META, type Language, type LeaderboardEntry } from '../types';
import { formatDuration } from '../services/storage';

interface LeaderboardViewProps {
  entries: LeaderboardEntry[];
  currentUserId?: string;
}

export function LeaderboardView({ entries, currentUserId }: LeaderboardViewProps) {
  const [search, setSearch] = useState('');
  const [langFilter, setLangFilter] = useState<Language | 'all'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (langFilter !== 'all' && e.favoriteLanguage !== langFilter) return false;
      if (q && !e.displayName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [entries, search, langFilter]);

  return (
    <div className="max-w-6xl mx-auto px-6 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight inline-flex items-center gap-3">
            <Trophy className="w-8 h-8 text-amber-400" />
            Global Leaderboard
          </h1>
          <p className="text-sm text-[#8b9bb8] mt-2">
            Live rankings updated automatically after every completed hackathon session.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search participant name..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0b1120] border border-white/[0.1] text-sm text-white placeholder:text-[#64748b] outline-none focus:border-[#3b82f6]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0b1120] border border-white/[0.1] overflow-x-auto">
          {(['all', 'c', 'cpp', 'python', 'java'] as const).map((lang) => (
            <button
              key={lang}
              onClick={() => setLangFilter(lang)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                langFilter === lang ? 'bg-[#3b82f6] text-white' : 'text-[#8b9bb8] hover:text-white'
              }`}
            >
              {lang === 'all' ? 'All Languages' : LANGUAGE_META[lang].name}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-[#0b1120] border border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.07] text-[11px] text-[#64748b]">
                <th className="py-3.5 px-5 font-medium">Rank</th>
                <th className="py-3.5 px-4 font-medium">Participant</th>
                <th className="py-3.5 px-4 font-medium">Language</th>
                <th className="py-3.5 px-4 font-medium text-right">Points</th>
                <th className="py-3.5 px-4 font-medium text-right">Accuracy</th>
                <th className="py-3.5 px-4 font-medium text-right">Solved</th>
                <th className="py-3.5 px-5 font-medium text-right">Best Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-sm">
              {filtered.map((entry, idx) => {
                const rank = idx + 1;
                const isMe = currentUserId && entry.userId === currentUserId;
                return (
                  <tr
                    key={entry.userId}
                    className={`transition-colors ${isMe ? 'bg-[#3b82f6]/10' : 'hover:bg-white/[0.025]'}`}
                  >
                    <td className="py-4 px-5 font-mono font-bold tabular-nums text-white">
                      <span
                        className={
                          rank === 1
                            ? 'text-amber-400'
                            : rank === 2
                              ? 'text-slate-300'
                              : rank === 3
                                ? 'text-orange-400'
                                : 'text-[#8b9bb8]'
                        }
                      >
                        #{rank}
                      </span>
                    </td>
                    <td className="py-4 px-4 font-medium text-white">
                      {entry.displayName}
                      {isMe && <span className="ml-2 text-xs text-sky-400 font-normal">(You)</span>}
                    </td>
                    <td className="py-4 px-4 text-xs text-[#9fb0cc]">
                      {LANGUAGE_META[entry.favoriteLanguage]?.name || 'Python'}
                    </td>
                    <td className="py-4 px-4 text-right font-mono font-bold tabular-nums text-sky-400">
                      {entry.totalPoints}
                    </td>
                    <td className="py-4 px-4 text-right font-mono font-semibold tabular-nums text-emerald-400">
                      {entry.avgAccuracy}%
                    </td>
                    <td className="py-4 px-4 text-right font-mono tabular-nums text-[#cbd5e1]">
                      {entry.problemsSolved}
                    </td>
                    <td className="py-4 px-5 text-right font-mono tabular-nums text-[#8b9bb8]">
                      {formatDuration(entry.bestTimeSeconds)}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-[#8b9bb8]">
                    No participants match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
