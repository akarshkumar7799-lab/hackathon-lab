import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import {
  ALL_CATEGORIES,
  DIFFICULTY_META,
  type Category,
  type ClientQuestion,
  type Difficulty,
} from '../types';

interface ChallengesViewProps {
  questions: ClientQuestion[];
  onSolveQuestion: (question: ClientQuestion) => void;
}

export function ChallengesView({ questions, onSolveQuestion }: ChallengesViewProps) {
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty | 'all'>('all');
  const [category, setCategory] = useState<Category | 'All Categories'>('All Categories');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return questions.filter((item) => {
      if (difficulty !== 'all' && item.difficulty !== difficulty) return false;
      if (category !== 'All Categories' && item.category !== category) return false;
      if (q && !`${item.title} ${item.category} ${item.conceptName}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [questions, search, difficulty, category]);

  return (
    <div className="max-w-7xl mx-auto px-6 py-12 space-y-8">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
          Challenge Library
        </h1>
        <p className="text-sm text-[#8b9bb8] mt-2 max-w-2xl">
          Explore {questions.length} algorithmic challenges across all 10 categories and 3 difficulty levels. Every problem runs against 10 automated test cases in C, C++, Python, and Java.
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search challenges by title or concept..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0b1120] border border-white/[0.1] text-sm text-white placeholder:text-[#64748b] outline-none focus:border-[#3b82f6]"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as Category | 'All Categories')}
          className="px-3.5 py-2.5 rounded-xl bg-[#0b1120] border border-white/[0.1] text-sm text-white outline-none focus:border-[#3b82f6]"
        >
          <option value="All Categories">All Categories</option>
          {ALL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0b1120] border border-white/[0.1] shrink-0">
          {(['all', 'easy', 'medium', 'hard'] as const).map((d) => (
            <button
              key={d}
              onClick={() => setDifficulty(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                difficulty === d ? 'bg-[#3b82f6] text-white' : 'text-[#8b9bb8] hover:text-white'
              }`}
            >
              {d === 'all' ? 'All' : DIFFICULTY_META[d].label}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#0b1120] border border-white/[0.08] p-12 text-center">
          <p className="text-sm text-[#8b9bb8]">No challenges matched your filters.</p>
          <button
            onClick={() => {
              setSearch('');
              setDifficulty('all');
              setCategory('All Categories');
            }}
            className="mt-4 px-4 py-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-xs font-semibold text-white transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((q) => {
            const diff = DIFFICULTY_META[q.difficulty];
            return (
              <div
                key={q.id}
                className="rounded-2xl bg-[#0b1120] border border-white/[0.08] hover:border-[#3b82f6]/40 p-6 flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs mb-3">
                    <span className={diff.colorClass}>{diff.label}</span>
                    <span className="font-mono text-[#8b9bb8] tabular-nums">{q.points} pts · {q.totalTestCases} tests</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">{q.title}</h3>
                  <p className="text-xs text-[#64748b] mt-1">{q.category}</p>
                  <p className="text-xs text-[#a5b4cf] mt-3 line-clamp-2 leading-relaxed">{q.statement}</p>
                </div>

                <div className="pt-4 mt-5 border-t border-white/[0.06] flex items-center justify-between gap-3">
                  <span className="text-[11px] text-[#64748b] truncate">C · C++ · Python · Java</span>
                  <button
                    onClick={() => onSolveQuestion(q)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0"
                  >
                    Solve <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
