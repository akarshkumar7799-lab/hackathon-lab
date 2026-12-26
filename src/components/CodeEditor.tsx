import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Send,
  Terminal,
  XCircle,
} from 'lucide-react';
import { LANGUAGE_META, type Language, type RunCodeResult, type SampleTestCase } from '../types';
import { tokenizeCode, tokenClass } from '../services/syntax';

interface CodeEditorProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  code: string;
  onCodeChange: (code: string) => void;
  onReset: () => void;
  onRun: (customStdin: string) => Promise<void>;
  onSubmit: () => Promise<void>;
  running: boolean;
  submitting: boolean;
  runResult: RunCodeResult | null;
  samples: SampleTestCase[];
  customStdin: string;
  onCustomStdinChange: (val: string) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export function CodeEditor({
  language,
  onLanguageChange,
  code,
  onCodeChange,
  onReset,
  onRun,
  onSubmit,
  running,
  submitting,
  runResult,
  samples,
  customStdin,
  onCustomStdinChange,
  isFullscreen,
  onToggleFullscreen,
}: CodeEditorProps) {
  const [consoleTab, setConsoleTab] = useState<'input' | 'output' | 'samples'>('input');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const highlightRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  const tokens = useMemo(() => tokenizeCode(code, language), [code, language]);
  const lines = useMemo(() => Math.max(1, code.split('\n').length), [code]);

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = ta.scrollTop;
      highlightRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;

    if (e.key === 'Tab') {
      e.preventDefault();
      const spaces = '    ';
      const next = code.slice(0, start) + spaces + code.slice(end);
      onCodeChange(next);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + spaces.length;
      });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const lineStart = code.lastIndexOf('\n', start - 1) + 1;
      const currentLine = code.slice(lineStart, start);
      const indentMatch = currentLine.match(/^\s*/);
      let indent = indentMatch ? indentMatch[0] : '';
      const trimmedEnd = currentLine.trimEnd();
      if (
        (language === 'python' && trimmedEnd.endsWith(':')) ||
        (language !== 'python' && trimmedEnd.endsWith('{'))
      ) {
        indent += '    ';
      }
      const next = code.slice(0, start) + '\n' + indent + code.slice(end);
      onCodeChange(next);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + 1 + indent.length;
      });
    }
  };

  const handleRunClick = async () => {
    setConsoleTab('output');
    await onRun(customStdin);
  };

  return (
    <div
      className={`flex flex-col bg-[#080d1a] border border-white/[0.08] overflow-hidden ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none' : 'rounded-2xl h-full min-h-[620px]'
      }`}
    >
      {/* Editor Toolbar */}
      <div className="px-4 py-2.5 bg-[#0c1324] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#060a14] border border-white/[0.06]">
            {(['c', 'cpp', 'python', 'java'] as Language[]).map((lang) => (
              <button
                key={lang}
                onClick={() => onLanguageChange(lang)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  language === lang
                    ? 'bg-[#3b82f6] text-white'
                    : 'text-[#8b9bb8] hover:text-white'
                }`}
              >
                {LANGUAGE_META[lang].name}
              </button>
            ))}
          </div>
          <span className="hidden xl:inline text-xs font-mono text-[#64748b] truncate">
            {LANGUAGE_META[language].extension}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onReset}
            title="Reset starter code"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-xs font-medium text-[#cbd5e1] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit full screen' : 'Full screen editor'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-[#cbd5e1] transition-colors shrink-0"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={handleRunClick}
            disabled={running || submitting}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#16213a] hover:bg-[#1e2d4d] border border-sky-500/30 text-sky-300 text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            Run Code
          </button>
          <button
            onClick={onSubmit}
            disabled={running || submitting}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-white text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Submit Code
          </button>
        </div>
      </div>

      {/* Editor Surface */}
      <div className="relative flex-1 flex overflow-hidden bg-[#060a14] min-h-[320px]">
        {/* Line Numbers Gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="select-none overflow-hidden py-4 px-3 text-right font-mono text-[13px] leading-[1.6] text-[#475569] bg-[#080d1a] border-r border-white/[0.06] shrink-0 min-w-[48px] tabular-nums"
        >
          {Array.from({ length: lines }, (_, idx) => (
            <div key={idx}>{idx + 1}</div>
          ))}
        </div>

        {/* Highlighted Overlay + Transparent Textarea */}
        <div className="relative flex-1 overflow-hidden">
          <pre
            ref={highlightRef}
            aria-hidden="true"
            className="absolute inset-0 m-0 py-4 px-4 font-mono text-[13px] leading-[1.6] whitespace-pre overflow-hidden pointer-events-none"
          >
            {tokens.map((tok, i) => (
              <span key={i} className={tokenClass(tok.type)}>
                {tok.text}
              </span>
            ))}
            {code.endsWith('\n') ? '\n' : ''}
          </pre>
          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => onCodeChange(e.target.value)}
            onScroll={syncScroll}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            aria-label="Code editor"
            className="code-input absolute inset-0 w-full h-full py-4 px-4 bg-transparent text-transparent caret-[#38bdf8] resize-none outline-none font-mono text-[13px] leading-[1.6] whitespace-pre overflow-auto selection:bg-[#3b82f6]/35"
          />
        </div>
      </div>

      {/* Console Panel */}
      <div className="border-t border-white/[0.08] bg-[#0a1020] flex flex-col max-h-[240px]">
        <div className="px-4 py-2 border-b border-white/[0.06] flex items-center justify-between gap-4">
          <div className="flex items-center gap-1">
            <Terminal className="w-3.5 h-3.5 text-[#64748b] mr-1.5" />
            <button
              onClick={() => setConsoleTab('input')}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                consoleTab === 'input' ? 'bg-white/[0.09] text-white' : 'text-[#8b9bb8] hover:text-white'
              }`}
            >
              Custom Input
            </button>
            <button
              onClick={() => setConsoleTab('output')}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                consoleTab === 'output' ? 'bg-white/[0.09] text-white' : 'text-[#8b9bb8] hover:text-white'
              }`}
            >
              Output Console
            </button>
            <button
              onClick={() => setConsoleTab('samples')}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                consoleTab === 'samples' ? 'bg-white/[0.09] text-white' : 'text-[#8b9bb8] hover:text-white'
              }`}
            >
              Sample Cases ({samples.length})
            </button>
          </div>
          {runResult && (
            <div className="flex items-center gap-2 text-xs tabular-nums">
              {runResult.status === 'OK' ? (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Ran in {runResult.executionTimeMs}ms
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-rose-400">
                  <XCircle className="w-3.5 h-3.5" /> {runResult.status}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="p-3.5 overflow-y-auto h-[165px]">
          {consoleTab === 'input' && (
            <textarea
              value={customStdin}
              onChange={(e) => onCustomStdinChange(e.target.value)}
              placeholder="Enter custom stdin input for Run Code..."
              className="w-full h-full bg-[#050811] border border-white/[0.07] rounded-lg p-3 font-mono text-xs text-[#e6ecf8] placeholder:text-[#4b5a73] resize-none outline-none focus:border-sky-500/40"
            />
          )}

          {consoleTab === 'output' && (
            <div className="h-full">
              {running ? (
                <div className="flex items-center gap-2 text-xs text-sky-400 font-mono">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Executing {LANGUAGE_META[language].name} code inside isolated sandbox...
                </div>
              ) : !runResult ? (
                <p className="text-xs text-[#64748b] font-mono">
                  Click "Run Code" to test your program with custom input, or "Submit Code" to grade against all 10 test cases.
                </p>
              ) : (
                <div className="space-y-2.5 font-mono text-xs">
                  {runResult.stdout && (
                    <div>
                      <div className="text-[11px] text-[#64748b] mb-1">Standard Output</div>
                      <pre className="p-2.5 rounded-lg bg-[#050811] border border-white/[0.06] text-emerald-200 whitespace-pre-wrap break-words">
                        {runResult.stdout}
                      </pre>
                    </div>
                  )}
                  {runResult.stderr && (
                    <div>
                      <div className="text-[11px] text-rose-400 mb-1">Diagnostics / Error</div>
                      <pre className="p-2.5 rounded-lg bg-rose-950/30 border border-rose-500/25 text-rose-200 whitespace-pre-wrap break-words">
                        {runResult.stderr}
                      </pre>
                    </div>
                  )}
                  {!runResult.stdout && !runResult.stderr && (
                    <p className="text-[#8b9bb8]">(Program exited cleanly with no output.)</p>
                  )}
                </div>
              )}
            </div>
          )}

          {consoleTab === 'samples' && (
            <div className="space-y-2.5">
              {samples.map((tc, i) => (
                <div
                  key={i}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-[#050811] border border-white/[0.06] font-mono text-xs"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[#64748b] mb-1">
                      <span>Sample {i + 1} Input</span>
                      <button
                        onClick={() => {
                          onCustomStdinChange(tc.input);
                          setConsoleTab('input');
                        }}
                        className="text-sky-400 hover:text-sky-300"
                      >
                        Load
                      </button>
                    </div>
                    <pre className="text-[#e6ecf8] whitespace-pre-wrap">{tc.input}</pre>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b] mb-1">Expected Output</div>
                    <pre className="text-emerald-300 whitespace-pre-wrap">{tc.expectedOutput}</pre>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
