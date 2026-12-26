export type Language = 'c' | 'cpp' | 'python' | 'java';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type Category =
  | 'Problem Solving'
  | 'Data Structures and Algorithms'
  | 'Loops and Conditions'
  | 'Arrays and Strings'
  | 'Functions and Recursion'
  | 'Object-Oriented Programming'
  | 'Mathematics and Logic'
  | 'Searching and Sorting'
  | 'Pattern Programming'
  | 'Real-World Coding Problems';

export const ALL_CATEGORIES: Category[] = [
  'Problem Solving',
  'Data Structures and Algorithms',
  'Loops and Conditions',
  'Arrays and Strings',
  'Functions and Recursion',
  'Object-Oriented Programming',
  'Mathematics and Logic',
  'Searching and Sorting',
  'Pattern Programming',
  'Real-World Coding Problems',
];

export const LANGUAGE_META: Record<
  Language,
  { id: Language; name: string; short: string; version: string; extension: string; tagline: string; image: string }
> = {
  c: {
    id: 'c',
    name: 'C',
    short: 'C',
    version: 'GCC 12 (C17)',
    extension: 'main.c',
    tagline: 'Low-level control, deterministic memory, raw execution speed.',
    image: '/src/assets/images/lang_c_emblem_1798290381611.jpg',
  },
  cpp: {
    id: 'cpp',
    name: 'C++',
    short: 'C++',
    version: 'G++ 12 (C++17)',
    extension: 'main.cpp',
    tagline: 'STL containers, zero-cost abstractions, competitive precision.',
    image: '/src/assets/images/lang_cpp_emblem_1798290383086.jpg',
  },
  python: {
    id: 'python',
    name: 'Python',
    short: 'PY',
    version: 'Python 3.11',
    extension: 'main.py',
    tagline: 'Expressive syntax, rapid prototyping, rich built-in structures.',
    image: '/src/assets/images/lang_python_emblem_1798290381386.jpg',
  },
  java: {
    id: 'java',
    name: 'Java',
    short: 'JAVA',
    version: 'Java 17 Sandbox',
    extension: 'Main.java',
    tagline: 'Strong typing, clean OOP design, structured problem solving.',
    image: '/src/assets/images/lang_java_emblem_1798290383381.jpg',
  },
};

export const DIFFICULTY_META: Record<
  Difficulty,
  { id: Difficulty; label: string; subtitle: string; points: number; timeHint: string; colorClass: string; accentHex: string }
> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    subtitle: 'Beginner level — core syntax, loops, conditionals, and foundational logic.',
    points: 10,
    timeHint: '5–8 min / problem',
    colorClass: 'text-emerald-400',
    accentHex: '#34d399',
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    subtitle: 'Intermediate level — arrays, strings, sorting, recursion, and OOP modeling.',
    points: 20,
    timeHint: '10–15 min / problem',
    colorClass: 'text-amber-400',
    accentHex: '#fbbf24',
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    subtitle: 'Advanced level — dynamic programming, graphs, invariants, and optimal algorithms.',
    points: 30,
    timeHint: '15–25 min / problem',
    colorClass: 'text-rose-400',
    accentHex: '#fb7185',
  },
};

export interface SampleTestCase {
  input: string;
  expectedOutput: string;
  explanation?: string;
}

export interface ClientQuestion {
  id: string;
  title: string;
  category: Category;
  difficulty: Difficulty;
  points: number;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string[];
  samples: SampleTestCase[];
  totalTestCases: number;
  starterCode: Record<Language, string>;
  supportedLanguages: Language[];
  conceptName: string;
}

export interface TestCaseResult {
  index: number;
  isSample: boolean;
  passed: boolean;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  stderr: string;
  timeMs: number;
  status: string;
}

export interface WrongAnswerExplanation {
  questionId: string;
  questionTitle: string;
  language: Language;
  difficulty: Difficulty;
  category: Category;
  problemStatement: string;
  submittedCode: string;
  expectedOutput: string;
  actualOutput: string;
  failingInput: string;
  whyIncorrect: string;
  conceptName: string;
  conceptExplanation: string;
  correctApproach: string;
  stepByStep: string[];
  correctedCode: string;
  tips: string[];
}

export interface SubmissionResult {
  questionId: string;
  questionTitle: string;
  language: Language;
  difficulty: Difficulty;
  category: Category;
  status:
    | 'Accepted'
    | 'Partial Answer'
    | 'Wrong Answer'
    | 'Compilation Error'
    | 'Runtime Error'
    | 'Time Limit Exceeded'
    | 'Security Blocked';
  passedCount: number;
  failedCount: number;
  totalCount: number;
  accuracy: number;
  executionTimeMs: number;
  scoreEarned: number;
  bonusScore: number;
  basePoints: number;
  compileError?: string;
  testResults: TestCaseResult[];
  explanation?: WrongAnswerExplanation;
  submittedCode: string;
  submittedAt: string;
}

export interface RunCodeResult {
  status: 'OK' | 'Compilation Error' | 'Runtime Error' | 'Time Limit Exceeded' | 'Security Blocked';
  stdout: string;
  stderr: string;
  executionTimeMs: number;
  engine: string;
}

export interface HackathonConfig {
  language: Language;
  difficulty: Difficulty;
  category: Category | 'All Categories';
  durationMinutes: number;
  questionCount: number;
}

export interface SessionSummary {
  sessionId: string;
  userId: string;
  language: Language;
  difficulty: Difficulty;
  category: string;
  durationMinutes: number;
  timeTakenSeconds: number;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  wrongCount: number;
  overallAccuracy: number;
  totalScore: number;
  bonusScore: number;
  performanceRating: string;
  completedAt: string;
  questionResults?: SubmissionResult[];
}

export interface UserProfile {
  userId: string;
  displayName: string;
  email: string;
  avatarUrl?: string;
  totalPoints: number;
  hackathonsParticipated: number;
  problemsSolved: number;
  highestAccuracy: number;
  avgAccuracy: number;
  totalSubmissions: number;
  bestTimeSeconds: number;
  favoriteLanguage: Language;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  totalPoints: number;
  avgAccuracy: number;
  highestAccuracy: number;
  problemsSolved: number;
  hackathonsCount: number;
  bestTimeSeconds: number;
  favoriteLanguage: Language;
  updatedAt?: unknown;
  isDemo?: boolean;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  requirement: string;
}

export interface PlatformStats {
  totalQuestions: number;
  totalTestCases: number;
  supportedLanguages: number;
  categoriesCount: number;
  engines: Record<Language, string>;
}
