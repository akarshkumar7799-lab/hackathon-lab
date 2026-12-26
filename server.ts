import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Category, Difficulty, Language, SubmissionResult, TestCaseResult } from './src/types.ts';
import { buildWrongAnswerExplanation } from './server/analyzer.ts';
import {
  executeSingleTest,
  getEngineLabels,
  normalizeOutput,
  prepareExecution,
  runCustomCode,
} from './server/executor.ts';
import {
  ALL_QUESTIONS,
  DEMO_LEADERBOARD,
  filterQuestions,
  getQuestionById,
  toClientQuestion,
} from './server/questions.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_LANGS = new Set<Language>(['c', 'cpp', 'python', 'java']);
const VALID_DIFFS = new Set<Difficulty>(['easy', 'medium', 'hard']);

// Basic in-memory rate limit per IP for code execution (protects server resources)
const execBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const b = execBuckets.get(ip);
  if (!b || now > b.resetAt) {
    execBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (b.count >= 45) return false;
  b.count++;
  return true;
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, engines: getEngineLabels() });
  });

  app.get('/api/stats', (_req, res) => {
    const totalTestCases = ALL_QUESTIONS.reduce(
      (sum, q) => sum + q.samples.length + q.hiddenTests.length,
      0
    );
    res.json({
      totalQuestions: ALL_QUESTIONS.length,
      totalTestCases,
      supportedLanguages: 4,
      categoriesCount: 10,
      engines: getEngineLabels(),
    });
  });

  app.get('/api/demo-leaderboard', (_req, res) => {
    res.json({ entries: DEMO_LEADERBOARD });
  });

  app.get('/api/questions', (req, res) => {
    const diffParam = typeof req.query.difficulty === 'string' ? req.query.difficulty : 'all';
    const catParam = typeof req.query.category === 'string' ? req.query.category : 'All Categories';
    const limitParam = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 0;

    const difficulty =
      diffParam === 'all' || VALID_DIFFS.has(diffParam as Difficulty)
        ? (diffParam as Difficulty | 'all')
        : 'all';

    const pool = filterQuestions({
      difficulty,
      category: catParam as Category | 'All Categories',
      limit: Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 30) : 0,
    });

    res.json({
      questions: pool.map(toClientQuestion),
      total: pool.length,
    });
  });

  app.post('/api/run', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Rate limit reached. Please wait a few seconds before running again.' });
      return;
    }

    const { language, code, stdin } = req.body ?? {};
    if (!VALID_LANGS.has(language)) {
      res.status(400).json({ error: 'Unsupported programming language.' });
      return;
    }
    if (typeof code !== 'string' || code.length > 20000) {
      res.status(400).json({ error: 'Invalid or oversized source code (max 20 KB).' });
      return;
    }
    const safeStdin = typeof stdin === 'string' ? stdin.slice(0, 16000) : '';

    try {
      const result = await runCustomCode(language, code, safeStdin);
      res.json(result);
    } catch (err) {
      res.status(500).json({
        status: 'Runtime Error',
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Unexpected execution failure.',
        executionTimeMs: 0,
        engine: getEngineLabels()[language as Language],
      });
    }
  });

  app.post('/api/submit', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Rate limit reached. Please wait a moment before submitting again.' });
      return;
    }

    const { questionId, language, code, elapsedSeconds } = req.body ?? {};
    if (!VALID_LANGS.has(language)) {
      res.status(400).json({ error: 'Unsupported programming language.' });
      return;
    }
    if (typeof questionId !== 'string' || questionId.length > 80) {
      res.status(400).json({ error: 'Invalid questionId.' });
      return;
    }
    if (typeof code !== 'string' || code.length > 20000) {
      res.status(400).json({ error: 'Invalid or oversized source code (max 20 KB).' });
      return;
    }

    const question = getQuestionById(questionId);
    if (!question) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }

    const allTests = [
      ...question.samples.map((t) => ({ input: t.input, expectedOutput: t.expectedOutput, isSample: true })),
      ...question.hiddenTests.map((t) => ({ input: t.input, expectedOutput: t.expectedOutput, isSample: false })),
    ];

    const session = await prepareExecution(language, code);
    const submittedAt = new Date().toISOString();

    try {
      if (session.securityError || session.compileError) {
        const status: SubmissionResult['status'] = session.securityError
          ? 'Security Blocked'
          : 'Compilation Error';
        const compileError = session.securityError || session.compileError;
        const testResults: TestCaseResult[] = allTests.map((tc, i) => ({
          index: i + 1,
          isSample: tc.isSample,
          passed: false,
          input: tc.isSample ? tc.input : `[Hidden Test #${i + 1}]`,
          expectedOutput: tc.isSample ? tc.expectedOutput : tc.expectedOutput,
          actualOutput: '',
          stderr: compileError || '',
          timeMs: 0,
          status,
        }));

        const payload: SubmissionResult = {
          questionId: question.id,
          questionTitle: question.title,
          language,
          difficulty: question.difficulty,
          category: question.category,
          status,
          passedCount: 0,
          failedCount: allTests.length,
          totalCount: allTests.length,
          accuracy: 0,
          executionTimeMs: 0,
          scoreEarned: 0,
          bonusScore: 0,
          basePoints: question.points,
          compileError,
          testResults,
          explanation: buildWrongAnswerExplanation(
            question,
            language,
            code,
            status,
            compileError,
            testResults
          ),
          submittedCode: code,
          submittedAt,
        };
        res.json(payload);
        return;
      }

      const testResults: TestCaseResult[] = [];
      let passedCount = 0;
      let totalTimeMs = 0;
      let worstNonPass: SubmissionResult['status'] | null = null;

      for (let i = 0; i < allTests.length; i++) {
        const tc = allTests[i];
        const r = await executeSingleTest(session, tc.input);
        totalTimeMs += r.timeMs;

        const normActual = normalizeOutput(r.stdout);
        const normExpected = normalizeOutput(tc.expectedOutput);
        const passed = r.status === 'OK' && normActual === normExpected;

        let tcStatus = 'Passed';
        if (!passed) {
          if (r.status === 'Time Limit Exceeded') {
            tcStatus = 'Time Limit Exceeded';
            worstNonPass = worstNonPass || 'Time Limit Exceeded';
          } else if (r.status === 'Runtime Error') {
            tcStatus = 'Runtime Error';
            worstNonPass = worstNonPass || 'Runtime Error';
          } else if (r.status === 'Compilation Error') {
            tcStatus = 'Compilation Error';
            worstNonPass = 'Compilation Error';
          } else {
            tcStatus = 'Wrong Answer';
            worstNonPass = worstNonPass || 'Wrong Answer';
          }
        } else {
          passedCount++;
        }

        testResults.push({
          index: i + 1,
          isSample: tc.isSample,
          passed,
          input: tc.isSample ? tc.input : `[Hidden Test #${i + 1}]`,
          expectedOutput: tc.expectedOutput,
          actualOutput: r.stdout.trim(),
          stderr: r.stderr,
          timeMs: r.timeMs,
          status: tcStatus,
        });
      }

      const totalCount = allTests.length;
      const failedCount = totalCount - passedCount;
      const accuracy = Math.round((passedCount / totalCount) * 100);

      let finalStatus: SubmissionResult['status'];
      if (passedCount === totalCount) {
        finalStatus = 'Accepted';
      } else if (passedCount > 0) {
        finalStatus = 'Partial Answer';
      } else {
        finalStatus = worstNonPass || 'Wrong Answer';
      }

      // Scoring rule: full points ONLY on 100% correct solution, plus speed bonus!
      let baseEarned = 0;
      let bonusScore = 0;
      if (finalStatus === 'Accepted') {
        baseEarned = question.points;
        const safeElapsed = typeof elapsedSeconds === 'number' && elapsedSeconds >= 0 ? elapsedSeconds : 9999;
        const fastThreshold = question.difficulty === 'easy' ? 120 : question.difficulty === 'medium' ? 240 : 420;
        const midThreshold = fastThreshold * 2;
        if (safeElapsed <= fastThreshold) {
          bonusScore = question.difficulty === 'easy' ? 5 : question.difficulty === 'medium' ? 8 : 12;
        } else if (safeElapsed <= midThreshold) {
          bonusScore = question.difficulty === 'easy' ? 2 : question.difficulty === 'medium' ? 4 : 6;
        }
      }

      const result: SubmissionResult = {
        questionId: question.id,
        questionTitle: question.title,
        language,
        difficulty: question.difficulty,
        category: question.category,
        status: finalStatus,
        passedCount,
        failedCount,
        totalCount,
        accuracy,
        executionTimeMs: totalTimeMs,
        scoreEarned: baseEarned + bonusScore,
        bonusScore,
        basePoints: question.points,
        testResults,
        submittedCode: code,
        submittedAt,
      };

      if (finalStatus !== 'Accepted') {
        result.explanation = buildWrongAnswerExplanation(
          question,
          language,
          code,
          finalStatus === 'Partial Answer' ? worstNonPass || 'Wrong Answer' : finalStatus,
          undefined,
          testResults
        );
      }

      res.json(result);
    } finally {
      await session.cleanup();
    }
  });

  // Mount Vite middleware in development, or serve built dist/ in production
  const isProd = process.env.NODE_ENV === 'production' || (fs.existsSync(path.join(__dirname, 'dist', 'index.html')) && !process.env.VITE_DEV_FORCE);
  if (isProd) {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`CODE ARENA server running on http://localhost:${port}`);
    console.log('Execution engines:', getEngineLabels());
  });
}

createApp().catch((err) => {
  console.error('Failed to start CODE ARENA server:', err);
  process.exit(1);
});
