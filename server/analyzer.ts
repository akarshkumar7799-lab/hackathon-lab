import type { Category, Difficulty, Language, TestCaseResult, WrongAnswerExplanation } from '../src/types.ts';

export interface MistakeRule {
  pattern: RegExp;
  message: string;
}

export interface ServerQuestion {
  id: string;
  title: string;
  category: Category;
  difficulty: Difficulty;
  points: number;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string[];
  samples: { input: string; expectedOutput: string; explanation?: string }[];
  hiddenTests: { input: string; expectedOutput: string }[];
  starterCode: Record<Language, string>;
  solutions: Record<Language, string>;
  conceptName: string;
  conceptExplanation: string;
  correctApproach: string;
  stepByStep: string[];
  commonMistakes: MistakeRule[];
  tips: string[];
}

function diagnoseCompileError(err: string, language: Language): string {
  const lower = err.toLowerCase();
  if (lower.includes("expected ';'") || lower.includes('expected semicolon')) {
    return `Syntax / compilation error: you are missing a semicolon (';') in your ${language.toUpperCase()} code. Check the line reported by the compiler and the line immediately above it.`;
  }
  if (lower.includes('undeclared') || lower.includes('was not declared') || lower.includes('cannot find symbol')) {
    return 'You used a variable or function name before declaring it (or misspelled its name/capitalization). Remember that identifiers are case-sensitive.';
  }
  if (lower.includes('indentationerror')) {
    return 'Python relies on consistent indentation (4 spaces per block). One or more lines inside a loop, conditional, or function are misaligned.';
  }
  if (lower.includes('expected') && (lower.includes('}') || lower.includes(')'))) {
    return 'Unmatched brackets or parentheses caused compilation to fail. Every opening `{` or `(` must have a matching closing `}` or `)`.';
  }
  if (lower.includes('syntaxerror') || lower.includes('invalid syntax')) {
    return 'There is a syntax error preventing execution. Check colons after `if`/`for`/`def`, matching quotes, and balanced parentheses.';
  }
  if (lower.includes('main method not found')) {
    return 'Java programs require an entry point: `public static void main(String[] args)` inside your `Main` class.';
  }
  return `Your code failed to compile with the following diagnostic:\n${err.split('\n').slice(0, 4).join('\n')}\nFix the syntax or type error above before re-submitting.`;
}

function diagnoseRuntimeError(err: string): string {
  const lower = err.toLowerCase();
  if (lower.includes('zero') || lower.includes('sigfpe') || lower.includes('zerodivisionerror')) {
    return 'Your program attempted to divide or take modulo by zero at runtime. Always guard division/modulo operations when the divisor can be 0.';
  }
  if (lower.includes('indexerror') || lower.includes('out of bounds') || lower.includes('outofbounds') || lower.includes('sigsegv') || lower.includes('segmentation')) {
    return 'Your program accessed an array/list index outside its valid range (0 to length - 1) or dereferenced invalid memory. Double-check loop bounds (`< n` instead of `<= n`).';
  }
  if (lower.includes('recursionerror') || lower.includes('stack overflow')) {
    return 'Infinite recursion occurred because your base case was missing or never reached, exhausting the call stack.';
  }
  if (lower.includes('valueerror') || lower.includes('inputmismatch') || lower.includes('numberformatexception')) {
    return 'Input parsing failed because your code tried to convert text that did not match the expected numeric format. Re-read the Input Format section carefully.';
  }
  if (lower.includes('eof') || lower.includes('nosuchelement')) {
    return 'Your code tried to read more input tokens/lines than the test case provided. Check your input loop condition and input count.';
  }
  if (lower.includes('nameerror')) {
    return 'A variable or function was referenced before it was defined (check spelling and scope).';
  }
  if (lower.includes('typeerror')) {
    return 'An operation was applied to incompatible data types (for example, adding a string and an integer without converting).';
  }
  return `A runtime error interrupted execution: ${err.split('\n')[0]}. Trace your code with the failing input line by line to see where it crashes.`;
}

function diagnoseOutputMismatch(
  question: ServerQuestion,
  submittedCode: string,
  actual: string,
  expected: string,
  failingInput: string
): string {
  if (actual.length === 0) {
    return 'Your program produced NO output at all. Make sure you print the final result to standard output (stdout) using `printf`, `cout`, `print`, or `System.out.println` — not just return it from a helper function.';
  }

  // Extra prompt text detection
  if (/\b(enter|input|please|type|result is|answer is|output:)\b/i.test(actual) && !/\b(enter|input|please|type|result is|answer is|output:)\b/i.test(expected)) {
    return `Your output contains extra prompt/label text ("${actual.slice(0, 80)}"), whereas automated judges compare exact stdout. Remove phrases like "Enter a number:" or "Result:" and print only the answer value.`;
  }

  // Case sensitivity mismatch
  if (actual.toLowerCase() === expected.toLowerCase() && actual !== expected) {
    return `Your answer is correct in value, but the letter casing does not match. Expected "${expected}" but got "${actual}". Output comparison is case-sensitive.`;
  }

  // Whitespace / newline mismatch
  const aNoWs = actual.replace(/\s+/g, '');
  const eNoWs = expected.replace(/\s+/g, '');
  if (aNoWs === eNoWs && actual !== expected) {
    return `Your values match, but spacing or newlines are formatted differently from the expected output. Expected "${expected.replace(/\n/g, '\\n')}" while your code printed "${actual.replace(/\n/g, '\\n')}".`;
  }

  // Numeric off-by-one or precision mismatch
  const aNum = Number(actual);
  const eNum = Number(expected);
  if (!Number.isNaN(aNum) && !Number.isNaN(eNum) && actual.trim() !== '' && expected.trim() !== '') {
    const diff = aNum - eNum;
    if (Math.abs(diff) === 1) {
      return `Off-by-one error: your output (${actual}) is off by exactly ${diff > 0 ? '+1' : '-1'} from the expected answer (${expected}) on input "${failingInput.replace(/\n/g, ' ')}". Check loop boundaries (\`<\` vs \`<=\`), 0-based vs 1-based indexing, or initial counter values.`;
    }
    if (Math.abs(diff) < 0.05 && Math.abs(diff) > 0) {
      return `Precision / rounding mismatch: your code printed ${actual}, while the expected answer is ${expected}. Check integer division vs floating-point division and decimal formatting.`;
    }
    if (aNum === -eNum && eNum !== 0) {
      return `Sign error: your output (${actual}) has the exact opposite sign of the expected output (${expected}). Check subtraction order or negative-number handling.`;
    }
  }

  // Reversed sequence check
  const aTokens = actual.split(/\s+/);
  const eTokens = expected.split(/\s+/);
  if (aTokens.length === eTokens.length && aTokens.length > 1 && [...aTokens].reverse().join(' ') === eTokens.join(' ')) {
    return 'Your program produced the right elements, but in the exact reverse order. Review your loop direction or reversal step.';
  }

  // Check question-specific common mistake regexes
  for (const rule of question.commonMistakes) {
    if (rule.pattern.test(submittedCode)) {
      return `${rule.message} (On input "${failingInput.replace(/\n/g, ' ')}", your code produced "${actual.slice(0, 80)}" instead of "${expected.slice(0, 80)}".)`;
    }
  }

  // Edge case heuristic
  if (/^(0|1|-|-\d)/.test(failingInput.trim())) {
    return `Your logic likely works for typical cases, but failed on the edge/boundary input "${failingInput.replace(/\n/g, ' ')}". Expected "${expected.slice(0, 80)}" but your program printed "${actual.slice(0, 80)}". Carefully trace small, zero, or negative values.`;
  }

  return `On test input "${failingInput.replace(/\n/g, ' ')}", your program printed "${actual.slice(0, 120)}" instead of the expected "${expected.slice(0, 120)}". Compare your step-by-step calculation against the approach below to spot where your logic diverges.`;
}

export function buildWrongAnswerExplanation(
  question: ServerQuestion,
  language: Language,
  submittedCode: string,
  status: string,
  compileError: string | undefined,
  testResults: TestCaseResult[]
): WrongAnswerExplanation {
  const firstFail = testResults.find((t) => !t.passed);
  const failingInput = firstFail ? firstFail.input : question.samples[0]?.input ?? '';
  const expectedOutput = firstFail ? firstFail.expectedOutput : question.samples[0]?.expectedOutput ?? '';
  const actualOutput =
    status === 'Compilation Error'
      ? compileError || 'Compilation failed.'
      : status === 'Security Blocked'
        ? 'Execution blocked by sandbox security policy.'
        : firstFail
          ? firstFail.status === 'Time Limit Exceeded'
            ? '[Time Limit Exceeded]'
            : firstFail.status === 'Runtime Error'
              ? `[Runtime Error] ${firstFail.stderr || firstFail.actualOutput}`
              : firstFail.actualOutput || '[No output produced]'
          : '';

  let whyIncorrect = '';
  if (status === 'Compilation Error') {
    whyIncorrect = diagnoseCompileError(compileError || '', language);
  } else if (status === 'Time Limit Exceeded') {
    whyIncorrect = `Your solution exceeded the time limit on input "${failingInput.replace(/\n/g, ' ')}". This usually happens because of an infinite loop (a loop variable not changing or wrong termination condition) or an algorithm with too high time complexity.`;
  } else if (status === 'Runtime Error') {
    whyIncorrect = diagnoseRuntimeError(firstFail?.stderr || actualOutput);
  } else if (status === 'Security Blocked') {
    whyIncorrect = 'Your code attempted to import or call an OS/file/network operation that is disallowed in the sandbox. Use only standard input/output (stdin/stdout).';
  } else {
    whyIncorrect = diagnoseOutputMismatch(question, submittedCode, actualOutput, expectedOutput, failingInput);
  }

  return {
    questionId: question.id,
    questionTitle: question.title,
    language,
    difficulty: question.difficulty,
    category: question.category,
    problemStatement: question.statement,
    submittedCode,
    expectedOutput,
    actualOutput,
    failingInput,
    whyIncorrect,
    conceptName: question.conceptName,
    conceptExplanation: question.conceptExplanation,
    correctApproach: question.correctApproach,
    stepByStep: question.stepByStep,
    correctedCode: question.solutions[language],
    tips: question.tips,
  };
}
