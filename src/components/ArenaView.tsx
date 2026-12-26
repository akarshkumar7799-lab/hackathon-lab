import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flag,
  XCircle,
} from 'lucide-react';
import {
  DIFFICULTY_META,
  LANGUAGE_META,
  type ClientQuestion,
  type HackathonConfig,
  type Language,
  type RunCodeResult,
  type SubmissionResult,
} from '../types';
import { AccuracyBar, AccuracyRing } from './AccuracyRing';
import { CodeEditor } from './CodeEditor';
import { WrongAnswerReview } from './WrongAnswerReview';
import { formatDuration } from '../services/storage';

interface ArenaViewProps {
  config: HackathonConfig;
  questions: ClientQuestion[];
  onRecordSubmission: (result: SubmissionResult) => void;
  onFinishHackathon: (payload: {
    results: Record<string, SubmissionResult>;
    timeTakenSeconds: number;
    autoSubmitted: boolean;
  }) => void;
  onExit: () => void;
}

export function ArenaView({
  config,
  questions,
  onRecordSubmission,
  onFinishHackathon,
  onExit,
}: ArenaViewProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [language, setLanguage] = useState<Language>(config.language);
  const [codeMap, setCodeMap] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const q of questions) {
      map[`${q.id}:${config.language}`] = q.starterCode[config.language];
    }
    return map;
  });
  const [stdinMap, setStdinMap] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const q of questions) {
      map[q.id] = q.samples[0]?.input ?? '';
    }
    return map;
  });
  const [runResults, setRunResults] = useState<Record<string, RunCodeResult>>({});
  const [submissions, setSubmissions] = useState<Record<string, SubmissionResult>>({});
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [leftTab, setLeftTab] = useState<'problem' | 'result' | 'review'>('problem');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const totalSeconds = config.durationMinutes * 60;
  const [remainingSeconds, setRemainingSeconds] = useState(totalSeconds);
  const finishedRef = useRef(false);
  const submissionsRef = useRef(submissions);
  submissionsRef.current = submissions;

  useEffect(() => {
    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          if (!finishedRef.current) {
            finishedRef.current = true;
            onFinishHackathon({
              results: submissionsRef.current,
              timeTakenSeconds: totalSeconds,
              autoSubmitted: true,
            });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [onFinishHackathon, totalSeconds]);

  const activeQ = questions[activeIdx];
  const codeKey = `${activeQ.id}:${language}`;
  const currentCode = codeMap[codeKey] ?? activeQ.starterCode[language];
  const activeSub = submissions[activeQ.id];
  const isWarning = remainingSeconds <= 300 && remainingSeconds > 0;
  const elapsedSeconds = totalSeconds - remainingSeconds;

  const handleLanguageChange = (nextLang: Language) => {
    setLanguage(nextLang);
    const nextKey = `${activeQ.id}:${nextLang}`;
    if (codeMap[nextKey] === undefined) {
      setCodeMap((prev) => ({ ...prev, [nextKey]: activeQ.starterCode[nextLang] }));
    }
  };

  const handleCodeChange = (val: string) => {
    setCodeMap((prev) => ({ ...prev, [codeKey]: val }));
  };

  const handleReset = () => {
    setCodeMap((prev) => ({ ...prev, [codeKey]: activeQ.starterCode[language] }));
    setErrorBanner(null);
  };

  const handleRun = async (customStdin: string) => {
    setRunning(true);
    setErrorBanner(null);
    try {
      const resp = await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          code: currentCode,
          stdin: customStdin,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorBanner(data.error || 'Failed to run code.');
        return;
      }
      setRunResults((prev) => ({ ...prev, [activeQ.id]: data as RunCodeResult }));
    } catch {
      setErrorBanner('Network error while connecting to execution sandbox.');
    } finally {
      setRunning(false);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setErrorBanner(null);
    try {
      const resp = await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId: activeQ.id,
          language,
          code: currentCode,
          elapsedSeconds,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorBanner(data.error || 'Submission failed.');
        return;
      }
      const res = data as SubmissionResult;
      setSubmissions((prev) => ({ ...prev, [activeQ.id]: res }));
      onRecordSubmission(res);
      setLeftTab(res.status === 'Accepted' ? 'result' : 'review');
    } catch {
      setErrorBanner('Network error while grading submission.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinishHackathon({
      results: submissions,
      timeTakenSeconds: elapsedSeconds,
      autoSubmitted: false,
    });
  };

  return (
    <div className="min-h-[calc(100vh-65px)] flex flex-col bg-[#050811]">
      {/* Arena Status Bar */}
      <div className="sticky top-[65px] z-30 bg-[#080d1a]/95 backdrop-blur-xl border-b border-white/[0.08] px-4 lg:px-6 py-3">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto max-w-full">
            {questions.map((q, idx) => {
              const sub = submissions[q.id];
              const isCurrent = idx === activeIdx;
              return (
                <button
                  key={q.id}
                  onClick={() => {
                    setActiveIdx(idx);
                    setLeftTab('problem');
                    setErrorBanner(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    isCurrent
                      ? 'bg-[#3b82f6] text-white'
                      : sub?.status === 'Accepted'
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                        : sub
                          ? 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
                          : 'bg-white/[0.04] text-[#8b9bb8] hover:text-white'
                  }`}
                >
                  Q{idx + 1}
                  {sub?.status === 'Accepted' && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {sub && sub.status !== 'Accepted' && <XCircle className="w-3.5 h-3.5" />}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg font-mono text-sm font-semibold tabular-nums border ${
                isWarning
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-[#0b1120] border-white/[0.1] text-white'
              }`}
            >
              <Clock className="w-4 h-4" />
              {formatDuration(remainingSeconds)}
            </div>
            <button
              onClick={handleFinish}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Flag className="w-3.5 h-3.5" />
              Finish Hackathon
            </button>
            <button
              onClick={onExit}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#8b9bb8] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Exit
            </button>
          </div>
        </div>
      </div>

      {/* 5-Minute Warning Banner */}
      {isWarning && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-6 py-2.5 text-xs text-amber-200 flex items-center justify-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          Less than 5 minutes remaining! Your hackathon will automatically submit when the countdown reaches 00:00.
        </div>
      )}

      {errorBanner && (
        <div className="bg-rose-500/15 border-b border-rose-500/30 px-6 py-2.5 text-xs text-rose-200 text-center">
          {errorBanner}
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex-1 max-w-[1600px] w-full mx-auto p-4 lg:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Pane: Problem / Result / Wrong Answer Review */}
        <div className="lg:col-span-5 rounded-2xl bg-[#0b1120] border border-white/[0.08] overflow-hidden flex flex-col max-h-[calc(100vh-145px)]">
          <div className="px-4 py-2.5 bg-[#0c1324] border-b border-white/[0.08] flex items-center gap-1 overflow-x-auto">
            <button
              onClick={() => setLeftTab('problem')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                leftTab === 'problem' ? 'bg-white/[0.1] text-white' : 'text-[#8b9bb8] hover:text-white'
              }`}
            >
              Problem
            </button>
            <button
              onClick={() => setLeftTab('result')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                leftTab === 'result' ? 'bg-white/[0.1] text-white' : 'text-[#8b9bb8] hover:text-white'
              }`}
            >
              Submission Result {activeSub ? `(${activeSub.accuracy}%)` : ''}
            </button>
            {activeSub?.explanation && (
              <button
                onClick={() => setLeftTab('review')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  leftTab === 'review' ? 'bg-rose-500/20 text-rose-300' : 'text-rose-400/90 hover:text-rose-300'
                }`}
              >
                Explanation
              </button>
            )}
          </div>

          <div className="p-5 overflow-y-auto space-y-6 text-sm flex-1">
            {leftTab === 'problem' && (
              <>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#8b9bb8] mb-2">
                    <span className={DIFFICULTY_META[activeQ.difficulty].colorClass}>
                      {DIFFICULTY_META[activeQ.difficulty].label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeQ.points} pts</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeQ.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeQ.totalTestCases} tests</span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white">{activeQ.title}</h2>
                </div>

                <p className="text-[#d6dfef] leading-relaxed whitespace-pre-line">{activeQ.statement}</p>

                <div className="space-y-4">
                  <div>
                    <h3 className="text-xs font-semibold text-sky-400 mb-1">Input Format</h3>
                    <p className="text-xs text-[#b3c0d8] leading-relaxed">{activeQ.inputFormat}</p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-sky-400 mb-1">Output Format</h3>
                    <p className="text-xs text-[#b3c0d8] leading-relaxed">{activeQ.outputFormat}</p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-sky-400 mb-1.5">Constraints</h3>
                    <ul className="space-y-1 font-mono text-xs text-[#9fb0cc] list-disc list-inside">
                      {activeQ.constraints.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-white">Sample Test Cases</h3>
                  {activeQ.samples.map((s, i) => (
                    <div
                      key={i}
                      className="rounded-xl bg-[#060b16] border border-white/[0.07] p-4 space-y-2.5 font-mono text-xs"
                    >
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="text-[11px] text-[#64748b] mb-1">Input {i + 1}</div>
                          <pre className="text-[#e6ecf8] whitespace-pre-wrap">{s.input}</pre>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#64748b] mb-1">Output {i + 1}</div>
                          <pre className="text-emerald-300 whitespace-pre-wrap">{s.expectedOutput}</pre>
                        </div>
                      </div>
                      {s.explanation && (
                        <p className="pt-2 border-t border-white/[0.06] font-sans text-[11px] text-[#8b9bb8]">
                          {s.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            {leftTab === 'result' && (
              <>
                {!activeSub ? (
                  <div className="py-12 text-center">
                    <p className="text-sm text-[#8b9bb8]">
                      Submit your {LANGUAGE_META[language].name} solution to calculate your accuracy percentage and run all {activeQ.totalTestCases} test cases.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Circular Accuracy Indicator & Core Metrics */}
                    <div className="p-5 rounded-2xl bg-[#070d1b] border border-white/[0.08] flex flex-col sm:flex-row items-center gap-6">
                      <AccuracyRing accuracy={activeSub.accuracy} size={120} />
                      <div className="flex-1 w-full space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-display text-lg font-bold ${
                              activeSub.status === 'Accepted'
                                ? 'text-emerald-400'
                                : activeSub.status === 'Partial Answer'
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                            }`}
                          >
                            {activeSub.status}
                          </span>
                          <span className="text-xs font-mono text-sky-400 tabular-nums">
                            +{activeSub.scoreEarned} pts
                          </span>
                        </div>
                        <AccuracyBar accuracy={activeSub.accuracy} />
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs tabular-nums">
                          <div>
                            <div className="text-[#64748b]">Passed</div>
                            <div className="font-mono font-semibold text-emerald-400">{activeSub.passedCount}</div>
                          </div>
                          <div>
                            <div className="text-[#64748b]">Failed</div>
                            <div className="font-mono font-semibold text-rose-400">{activeSub.failedCount}</div>
                          </div>
                          <div>
                            <div className="text-[#64748b]">Total</div>
                            <div className="font-mono font-semibold text-white">{activeSub.totalCount}</div>
                          </div>
                          <div>
                            <div className="text-[#64748b]">Runtime</div>
                            <div className="font-mono font-semibold text-sky-300">{activeSub.executionTimeMs}ms</div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {activeSub.bonusScore > 0 && (
                      <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-4 py-3 text-xs text-emerald-200">
                        Speed Bonus Earned: +{activeSub.bonusScore} extra points added to your {activeSub.basePoints} base points!
                      </div>
                    )}

                    {/* Test Case Grid */}
                    <div>
                      <h3 className="text-xs font-semibold text-white mb-2.5">
                        Test Case Breakdown ({activeSub.passedCount}/{activeSub.totalCount})
                      </h3>
                      <div className="space-y-2">
                        {activeSub.testResults.map((tc) => (
                          <div
                            key={tc.index}
                            className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                              tc.passed
                                ? 'bg-emerald-500/[0.06] border-emerald-500/20 text-emerald-200'
                                : 'bg-rose-500/[0.06] border-rose-500/20 text-rose-200'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 font-medium">
                              {tc.passed ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5 text-rose-400" />
                              )}
                              Test #{tc.index} · {tc.isSample ? 'Sample' : 'Hidden'}
                            </span>
                            <span className="font-mono text-[11px] tabular-nums">
                              {tc.status} · {tc.timeMs}ms
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {activeSub.explanation && (
                      <button
                        onClick={() => setLeftTab('review')}
                        className="w-full py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-200 text-xs font-semibold transition-colors"
                      >
                        Open Detailed Wrong Answer Explanation
                      </button>
                    )}
                  </div>
                )}
              </>
            )}

            {leftTab === 'review' && activeSub?.explanation && (
              <WrongAnswerReview explanation={activeSub.explanation} compact />
            )}
          </div>
        </div>

        {/* Right Pane: Code Editor */}
        <div className="lg:col-span-7 h-[calc(100vh-145px)] min-h-[620px]">
          <CodeEditor
            language={language}
            onLanguageChange={handleLanguageChange}
            code={currentCode}
            onCodeChange={handleCodeChange}
            onReset={handleReset}
            onRun={handleRun}
            onSubmit={handleSubmit}
            running={running}
            submitting={submitting}
            runResult={runResults[activeQ.id] ?? null}
            samples={activeQ.samples}
            customStdin={stdinMap[activeQ.id] ?? ''}
            onCustomStdinChange={(val) => setStdinMap((prev) => ({ ...prev, [activeQ.id]: val }))}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => setIsFullscreen((f) => !f)}
          />
        </div>
      </div>
    </div>
  );
}
