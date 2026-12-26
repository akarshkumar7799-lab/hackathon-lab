import { useState } from 'react';
import { ArrowRight, Clock, Layers, X } from 'lucide-react';
import {
  ALL_CATEGORIES,
  DIFFICULTY_META,
  LANGUAGE_META,
  type Category,
  type Difficulty,
  type HackathonConfig,
  type Language,
} from '../types';

interface SetupModalProps {
  initialLanguage?: Language;
  initialDifficulty?: Difficulty;
  initialCategory?: Category | 'All Categories';
  onClose: () => void;
  onStart: (config: HackathonConfig) => void;
}

export function SetupModal({
  initialLanguage = 'python',
  initialDifficulty = 'easy',
  initialCategory = 'All Categories',
  onClose,
  onStart,
}: SetupModalProps) {
  const [language, setLanguage] = useState<Language>(initialLanguage);
  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);
  const [category, setCategory] = useState<Category | 'All Categories'>(initialCategory);
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [questionCount, setQuestionCount] = useState<number>(5);

  const handleLaunch = () => {
    onStart({
      language,
      difficulty,
      category,
      durationMinutes,
      questionCount: category === 'All Categories' ? questionCount : 1,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div className="w-full max-w-2xl rounded-2xl bg-[#0b1120] border border-white/[0.1] overflow-hidden shadow-2xl">
        <div className="px-6 py-5 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Configure Your Hackathon</h2>
            <p className="text-xs text-[#8b9bb8] mt-0.5">
              Select your programming language, difficulty tier, category, and countdown timer.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close setup"
            className="w-9 h-9 rounded-lg hover:bg-white/[0.06] flex items-center justify-center text-[#8b9bb8] hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* 1. Language Selection */}
          <div>
            <label className="block text-xs font-semibold text-[#cbd5e1] mb-2.5">
              1. Programming Language
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(['c', 'cpp', 'python', 'java'] as Language[]).map((lang) => {
                const meta = LANGUAGE_META[lang];
                const active = language === lang;
                return (
                  <button
                    key={lang}
                    onClick={() => setLanguage(lang)}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      active
                        ? 'bg-[#3b82f6]/15 border-[#3b82f6] text-white'
                        : 'bg-[#070b15] border-white/[0.08] text-[#cbd5e1] hover:border-white/20'
                    }`}
                  >
                    <div className="font-display text-lg font-bold">{meta.name}</div>
                    <div className="text-[11px] text-[#8b9bb8] mt-0.5 truncate">{meta.version}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Difficulty Selection */}
          <div>
            <label className="block text-xs font-semibold text-[#cbd5e1] mb-2.5">
              2. Difficulty Level
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((diff) => {
                const meta = DIFFICULTY_META[diff];
                const active = difficulty === diff;
                return (
                  <button
                    key={diff}
                    onClick={() => setDifficulty(diff)}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      active
                        ? 'bg-[#8b5cf6]/15 border-[#8b5cf6] text-white'
                        : 'bg-[#070b15] border-white/[0.08] text-[#cbd5e1] hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-display text-base font-bold ${active ? 'text-white' : meta.colorClass}`}>
                        {meta.label}
                      </span>
                      <span className="text-xs font-mono text-[#8b9bb8] tabular-nums">{meta.points} pts</span>
                    </div>
                    <div className="text-[11px] text-[#8b9bb8] mt-1">{meta.timeHint}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Category */}
          <div>
            <label htmlFor="setup-category" className="flex items-center gap-1.5 text-xs font-semibold text-[#cbd5e1] mb-2">
              <Layers className="w-3.5 h-3.5 text-sky-400" />
              3. Challenge Category
            </label>
            <select
              id="setup-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as Category | 'All Categories')}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b15] border border-white/[0.1] text-sm text-white outline-none focus:border-[#3b82f6]"
            >
              <option value="All Categories">All Categories (Mixed Marathon)</option>
              {ALL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Duration & Count */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#cbd5e1] mb-2">
                <Clock className="w-3.5 h-3.5 text-sky-400" />
                Challenge Duration
              </label>
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#070b15] border border-white/[0.08]">
                {[15, 30, 45, 60].map((m) => (
                  <button
                    key={m}
                    onClick={() => setDurationMinutes(m)}
                    className={`flex-1 py-2 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                      durationMinutes === m ? 'bg-[#3b82f6] text-white' : 'text-[#8b9bb8] hover:text-white'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            {category === 'All Categories' && (
              <div>
                <label className="block text-xs font-semibold text-[#cbd5e1] mb-2">
                  Number of Problems
                </label>
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#070b15] border border-white/[0.08]">
                  {[3, 5, 8, 10].map((cnt) => (
                    <button
                      key={cnt}
                      onClick={() => setQuestionCount(cnt)}
                      className={`flex-1 py-2 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                        questionCount === cnt ? 'bg-[#8b5cf6] text-white' : 'text-[#8b9bb8] hover:text-white'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 bg-[#070b15] border-t border-white/[0.08] flex items-center justify-between gap-4">
          <div className="text-xs text-[#8b9bb8]">
            {LANGUAGE_META[language].name} · {DIFFICULTY_META[difficulty].label} · {durationMinutes} min timer
          </div>
          <button
            onClick={handleLaunch}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6] hover:from-[#2563eb] hover:to-[#7c3aed] text-white text-sm font-semibold transition-all whitespace-nowrap shrink-0"
          >
            Enter Arena
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
