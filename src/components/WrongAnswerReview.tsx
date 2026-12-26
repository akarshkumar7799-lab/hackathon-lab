import { useState } from 'react';
import { AlertTriangle, BookOpen, Check, CheckCircle2, Copy, Lightbulb, ListOrdered, Wrench } from 'lucide-react';
import { LANGUAGE_META, type Language, type WrongAnswerExplanation } from '../types';
import { tokenizeCode, tokenClass } from '../services/syntax';

function HighlightedBlock({ code, language }: { code: string; language: Language }) {
  const tokens = tokenizeCode(code, language);
  return (
    <pre className="p-4 rounded-xl bg-[#050811] border border-white/[0.07] overflow-x-auto text-xs leading-relaxed font-mono">
      {tokens.map((tok, i) => (
        <span key={i} className={tokenClass(tok.type)}>
          {tok.text}
        </span>
      ))}
    </pre>
  );
}

interface WrongAnswerReviewProps {
  explanation: WrongAnswerExplanation;
  compact?: boolean;
}

export function WrongAnswerReview({ explanation, compact = false }: WrongAnswerReviewProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(explanation.correctedCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="rounded-2xl bg-[#0b1120] border border-rose-500/20 overflow-hidden">
      <div className="px-5 py-4 bg-rose-500/[0.07] border-b border-rose-500/15 flex items-center gap-3">
        <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
        <div className="min-w-0">
          <h3 className="font-display text-base font-semibold text-white truncate">
            Wrong Answer Review · {explanation.questionTitle}
          </h3>
          <p className="text-xs text-[#a5b4cf]">
            {LANGUAGE_META[explanation.language].name} · {explanation.category} · {explanation.difficulty.charAt(0).toUpperCase() + explanation.difficulty.slice(1)}
          </p>
        </div>
      </div>

      <div className={`${compact ? 'p-5 space-y-5' : 'p-6 space-y-6'} text-sm`}>
        {/* 1. Original Question */}
        <section>
          <h4 className="text-xs font-semibold text-[#8b9bb8] mb-1.5">1. Original Question</h4>
          <p className="text-[#dce4f5] leading-relaxed whitespace-pre-line">{explanation.problemStatement}</p>
        </section>

        {/* 2. User's Submitted Code */}
        <section>
          <h4 className="text-xs font-semibold text-[#8b9bb8] mb-2">2. Your Submitted Code</h4>
          <HighlightedBlock code={explanation.submittedCode} language={explanation.language} />
        </section>

        {/* 3 & 4. Expected vs Actual Output */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="rounded-xl bg-[#060b16] border border-emerald-500/20 p-4">
            <h4 className="text-xs font-semibold text-emerald-400 mb-1.5">3. Expected Output</h4>
            <pre className="font-mono text-xs text-emerald-200 whitespace-pre-wrap break-words">
              {explanation.expectedOutput || '(empty)'}
            </pre>
            {explanation.failingInput && (
              <p className="mt-2 pt-2 border-t border-white/[0.06] text-[11px] text-[#8b9bb8] font-mono">
                Input: {explanation.failingInput}
              </p>
            )}
          </section>

          <section className="rounded-xl bg-[#060b16] border border-rose-500/20 p-4">
            <h4 className="text-xs font-semibold text-rose-400 mb-1.5">4. Actual Output</h4>
            <pre className="font-mono text-xs text-rose-200 whitespace-pre-wrap break-words">
              {explanation.actualOutput || '[No output produced]'}
            </pre>
          </section>
        </div>

        {/* 5. Why Incorrect */}
        <section className="rounded-xl bg-amber-500/[0.06] border border-amber-500/20 p-4">
          <div className="flex items-center gap-2 mb-1.5">
            <Wrench className="w-4 h-4 text-amber-400 shrink-0" />
            <h4 className="text-xs font-semibold text-amber-300">5. Why Your Answer Is Incorrect</h4>
          </div>
          <p className="text-[#f3e8d2] leading-relaxed whitespace-pre-line">{explanation.whyIncorrect}</p>
        </section>

        {/* 6. Programming Concept Explanation */}
        <section>
          <div className="flex items-center gap-2 mb-1.5">
            <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
            <h4 className="text-xs font-semibold text-sky-300">
              6. Concept Involved: {explanation.conceptName}
            </h4>
          </div>
          <p className="text-[#cbd5e1] leading-relaxed">{explanation.conceptExplanation}</p>
        </section>

        {/* 7. Correct Approach */}
        <section>
          <div className="flex items-center gap-2 mb-1.5">
            <CheckCircle2 className="w-4 h-4 text-violet-400 shrink-0" />
            <h4 className="text-xs font-semibold text-violet-300">7. Correct Approach</h4>
          </div>
          <p className="text-[#cbd5e1] leading-relaxed">{explanation.correctApproach}</p>
        </section>

        {/* 8. Step-by-Step Solution */}
        <section>
          <div className="flex items-center gap-2 mb-2">
            <ListOrdered className="w-4 h-4 text-sky-400 shrink-0" />
            <h4 className="text-xs font-semibold text-sky-300">8. Step-by-Step Solution</h4>
          </div>
          <ol className="space-y-1.5 list-decimal list-inside text-[#cbd5e1] leading-relaxed">
            {explanation.stepByStep.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
        </section>

        {/* 9. Corrected Code */}
        <section>
          <div className="flex items-center justify-between gap-3 mb-2">
            <h4 className="text-xs font-semibold text-emerald-300">
              9. Corrected Code ({LANGUAGE_META[explanation.language].name})
            </h4>
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-[#e6ecf8] transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Solution'}
            </button>
          </div>
          <HighlightedBlock code={explanation.correctedCode} language={explanation.language} />
        </section>

        {/* 10. Tips */}
        <section className="rounded-xl bg-[#070d1b] border border-white/[0.08] p-4">
          <div className="flex items-center gap-2 mb-2">
            <Lightbulb className="w-4 h-4 text-[#8b5cf6] shrink-0" />
            <h4 className="text-xs font-semibold text-violet-300">10. Tips to Avoid This Mistake</h4>
          </div>
          <ul className="space-y-1.5 list-disc list-inside text-[#cbd5e1] leading-relaxed">
            {explanation.tips.map((tip, idx) => (
              <li key={idx}>{tip}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
