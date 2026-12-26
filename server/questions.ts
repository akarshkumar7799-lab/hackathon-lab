import type { Category, ClientQuestion, Difficulty, LeaderboardEntry } from '../src/types.ts';
import type { ServerQuestion } from './analyzer.ts';
import { EASY_QUESTIONS } from './questionsEasy.ts';
import { MEDIUM_QUESTIONS } from './questionsMedium.ts';
import { HARD_QUESTIONS } from './questionsHard.ts';

export const ALL_QUESTIONS: ServerQuestion[] = [
  ...EASY_QUESTIONS,
  ...MEDIUM_QUESTIONS,
  ...HARD_QUESTIONS,
];

export function toClientQuestion(q: ServerQuestion): ClientQuestion {
  return {
    id: q.id,
    title: q.title,
    category: q.category,
    difficulty: q.difficulty,
    points: q.points,
    statement: q.statement,
    inputFormat: q.inputFormat,
    outputFormat: q.outputFormat,
    constraints: q.constraints,
    samples: q.samples,
    totalTestCases: q.samples.length + q.hiddenTests.length,
    starterCode: q.starterCode,
    supportedLanguages: ['c', 'cpp', 'python', 'java'],
    conceptName: q.conceptName,
  };
}

export function filterQuestions(opts: {
  difficulty?: Difficulty | 'all';
  category?: Category | 'All Categories' | 'all';
  limit?: number;
}): ServerQuestion[] {
  let pool = ALL_QUESTIONS;
  if (opts.difficulty && opts.difficulty !== 'all') {
    pool = pool.filter((q) => q.difficulty === opts.difficulty);
  }
  if (opts.category && opts.category !== 'All Categories' && opts.category !== 'all') {
    pool = pool.filter((q) => q.category === opts.category);
  }
  if (opts.limit && opts.limit > 0) {
    return pool.slice(0, opts.limit);
  }
  return pool;
}

export function getQuestionById(id: string): ServerQuestion | undefined {
  return ALL_QUESTIONS.find((q) => q.id === id);
}

export const DEMO_LEADERBOARD: LeaderboardEntry[] = [
  {
    userId: 'demo-arjun-m',
    displayName: 'Arjun Mehta',
    totalPoints: 640,
    avgAccuracy: 96,
    highestAccuracy: 100,
    problemsSolved: 28,
    hackathonsCount: 11,
    bestTimeSeconds: 412,
    favoriteLanguage: 'cpp',
    isDemo: true,
  },
  {
    userId: 'demo-elena-r',
    displayName: 'Elena Rostova',
    totalPoints: 590,
    avgAccuracy: 94,
    highestAccuracy: 100,
    problemsSolved: 25,
    hackathonsCount: 9,
    bestTimeSeconds: 468,
    favoriteLanguage: 'python',
    isDemo: true,
  },
  {
    userId: 'demo-kenji-t',
    displayName: 'Kenji Takahashi',
    totalPoints: 535,
    avgAccuracy: 91,
    highestAccuracy: 100,
    problemsSolved: 23,
    hackathonsCount: 8,
    bestTimeSeconds: 515,
    favoriteLanguage: 'c',
    isDemo: true,
  },
  {
    userId: 'demo-priya-n',
    displayName: 'Priya Nair',
    totalPoints: 490,
    avgAccuracy: 92,
    highestAccuracy: 100,
    problemsSolved: 21,
    hackathonsCount: 8,
    bestTimeSeconds: 540,
    favoriteLanguage: 'java',
    isDemo: true,
  },
  {
    userId: 'demo-marcus-l',
    displayName: 'Marcus Lindqvist',
    totalPoints: 430,
    avgAccuracy: 87,
    highestAccuracy: 100,
    problemsSolved: 19,
    hackathonsCount: 7,
    bestTimeSeconds: 612,
    favoriteLanguage: 'cpp',
    isDemo: true,
  },
  {
    userId: 'demo-sofia-g',
    displayName: 'Sofia Garcia',
    totalPoints: 375,
    avgAccuracy: 85,
    highestAccuracy: 100,
    problemsSolved: 16,
    hackathonsCount: 6,
    bestTimeSeconds: 685,
    favoriteLanguage: 'python',
    isDemo: true,
  },
  {
    userId: 'demo-david-k',
    displayName: 'David Kim',
    totalPoints: 320,
    avgAccuracy: 82,
    highestAccuracy: 90,
    problemsSolved: 14,
    hackathonsCount: 5,
    bestTimeSeconds: 742,
    favoriteLanguage: 'java',
    isDemo: true,
  },
  {
    userId: 'demo-maya-p',
    displayName: 'Maya Patel',
    totalPoints: 260,
    avgAccuracy: 80,
    highestAccuracy: 90,
    problemsSolved: 12,
    hackathonsCount: 4,
    bestTimeSeconds: 805,
    favoriteLanguage: 'c',
    isDemo: true,
  },
];
