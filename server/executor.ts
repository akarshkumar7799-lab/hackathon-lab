import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Language, RunCodeResult } from '../src/types.ts';
import { runJavaSandbox } from './javaRunner.ts';

const MAX_OUTPUT_BYTES = 64 * 1024;
const COMPILE_TIMEOUT_MS = 6000;
const RUN_TIMEOUT_MS = 2500;

function detectBinary(bin: string): boolean {
  const res = spawnSync('which', [bin], { stdio: 'ignore' });
  return res.status === 0;
}

export const HAS_GCC = detectBinary('gcc');
export const HAS_GXX = detectBinary('g++');
export const HAS_PYTHON = detectBinary('python3');
export const HAS_JAVAC = detectBinary('javac') && detectBinary('java');

export function getEngineLabels(): Record<Language, string> {
  return {
    c: HAS_GCC ? 'GCC 12 (Native Sandbox)' : 'Unavailable',
    cpp: HAS_GXX ? 'G++ 12 (Native Sandbox)' : 'Unavailable',
    python: HAS_PYTHON ? 'Python 3.11 (Native Sandbox)' : 'Unavailable',
    java: HAS_JAVAC ? 'OpenJDK (Native Sandbox)' : 'Java 17 VM Sandbox',
  };
}

const SECURITY_PATTERNS: Record<Language, RegExp[]> = {
  c: [
    /\b(system|popen|fork|vfork|execv|execl|execvp|execlp|execve|posix_spawn|kill|socket|connect|bind|listen|dlopen)\s*\(/,
    /#\s*include\s*<\s*(sys\/socket|netinet\/|arpa\/|netdb|sys\/ptrace|unistd\.h|sys\/wait|fcntl\.h)/,
    /\bfopen\s*\(/,
    /\bremove\s*\(|\bunlink\s*\(|\brename\s*\(/,
  ],
  cpp: [
    /\b(system|popen|fork|vfork|execv|execl|execvp|execlp|execve|posix_spawn|kill|socket|connect|bind|listen|dlopen)\s*\(/,
    /#\s*include\s*<\s*(sys\/socket|netinet\/|arpa\/|netdb|filesystem|fstream|unistd\.h|sys\/wait)/,
    /\b(ifstream|ofstream|fstream|fopen)\b/,
  ],
  python: [
    /\b(import|from)\s+(os|sys\s*\.\s*modules|subprocess|socket|urllib|http|requests|shutil|ctypes|multiprocessing|threading|pathlib|tempfile|pickle|signal|pty|fcntl|resource|importlib)\b/,
    /\b(eval|exec|compile|__import__|open)\s*\(/,
    /\bos\.system|\bos\.popen|\bsubprocess\./,
  ],
  java: [
    /\b(Runtime\.getRuntime|ProcessBuilder|java\.io\.File|java\.net\.|java\.nio\.file|Class\.forName|System\.exit|Thread\.)\b/,
  ],
};

function checkStaticSecurity(language: Language, code: string): string | null {
  if (typeof code !== 'string') return 'Invalid source code payload.';
  if (code.length > 20000) return 'Source code exceeds maximum allowed size (20 KB).';
  if (code.trim().length === 0) return 'Source code is empty.';

  for (const re of SECURITY_PATTERNS[language]) {
    if (re.test(code)) {
      return 'Your code references restricted OS, network, or filesystem APIs that are disabled in the CODE ARENA sandbox.';
    }
  }
  return null;
}

interface ProcessResult {
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  outputLimitExceeded: boolean;
  timeMs: number;
}

function runIsolatedProcess(
  command: string,
  args: string[],
  cwd: string,
  stdin: string,
  timeoutMs: number
): Promise<ProcessResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    const minimalEnv: NodeJS.ProcessEnv = {
      PATH: '/usr/local/bin:/usr/bin:/bin',
      HOME: cwd,
      TMPDIR: cwd,
      PYTHONDONTWRITEBYTECODE: '1',
      PYTHONUNBUFFERED: '1',
      LC_ALL: 'C.UTF-8',
    };

    const child = spawn(command, args, {
      cwd,
      env: minimalEnv,
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let totalBytes = 0;
    let timedOut = false;
    let outputLimitExceeded = false;
    let settled = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    const onChunk = (target: 'out' | 'err', chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_OUTPUT_BYTES) {
        outputLimitExceeded = true;
        child.kill('SIGKILL');
        return;
      }
      if (target === 'out') stdout += chunk.toString('utf8');
      else stderr += chunk.toString('utf8');
    };

    child.stdout.on('data', (d: Buffer) => onChunk('out', d));
    child.stderr.on('data', (d: Buffer) => onChunk('err', d));

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        exitCode: 1,
        signal: null,
        stdout,
        stderr: err.message,
        timedOut: false,
        outputLimitExceeded: false,
        timeMs: Date.now() - start,
      });
    });

    child.on('close', (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        exitCode: code,
        signal,
        stdout,
        stderr,
        timedOut,
        outputLimitExceeded,
        timeMs: Date.now() - start,
      });
    });

    if (stdin && stdin.length > 0) {
      child.stdin.write(stdin);
    }
    child.stdin.end();
  });
}

export interface CompiledSession {
  language: Language;
  dir: string;
  runCmd: string;
  runArgs: string[];
  cleanup: () => Promise<void>;
  compileError?: string;
  securityError?: string;
  useJavaVm?: boolean;
  javaSource?: string;
}

export async function prepareExecution(language: Language, code: string): Promise<CompiledSession> {
  const secErr = checkStaticSecurity(language, code);
  const noop = async () => {};
  if (secErr) {
    return { language, dir: '', runCmd: '', runArgs: [], cleanup: noop, securityError: secErr };
  }

  if (language === 'java' && !HAS_JAVAC) {
    return {
      language,
      dir: '',
      runCmd: '',
      runArgs: [],
      cleanup: noop,
      useJavaVm: true,
      javaSource: code,
    };
  }

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'codearena-'));
  const cleanup = async () => {
    try {
      await fs.rm(dir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup errors
    }
  };

  if (language === 'python') {
    const file = path.join(dir, 'main.py');
    await fs.writeFile(file, code, 'utf8');
    // Pre-check syntax cleanly using py_compile
    const check = await runIsolatedProcess(
      'python3',
      ['-I', '-B', '-m', 'py_compile', file],
      dir,
      '',
      COMPILE_TIMEOUT_MS
    );
    if (check.exitCode !== 0) {
      await cleanup();
      return {
        language,
        dir: '',
        runCmd: '',
        runArgs: [],
        cleanup: noop,
        compileError: check.stderr.replaceAll(dir + path.sep, '') || 'Python syntax error.',
      };
    }
    return {
      language,
      dir,
      runCmd: 'python3',
      runArgs: ['-I', '-B', file],
      cleanup,
    };
  }

  if (language === 'c') {
    const src = path.join(dir, 'main.c');
    const bin = path.join(dir, 'main');
    await fs.writeFile(src, code, 'utf8');
    const compile = await runIsolatedProcess(
      'gcc',
      ['-std=c17', '-O1', '-Wall', '-Wextra', '-pipe', src, '-o', bin, '-lm'],
      dir,
      '',
      COMPILE_TIMEOUT_MS
    );
    if (compile.exitCode !== 0) {
      await cleanup();
      return {
        language,
        dir: '',
        runCmd: '',
        runArgs: [],
        cleanup: noop,
        compileError: compile.stderr.replaceAll(dir + path.sep, '') || 'C compilation failed.',
      };
    }
    return { language, dir, runCmd: bin, runArgs: [], cleanup };
  }

  if (language === 'cpp') {
    const src = path.join(dir, 'main.cpp');
    const bin = path.join(dir, 'main');
    await fs.writeFile(src, code, 'utf8');
    const compile = await runIsolatedProcess(
      'g++',
      ['-std=c++17', '-O1', '-Wall', '-pipe', src, '-o', bin],
      dir,
      '',
      COMPILE_TIMEOUT_MS
    );
    if (compile.exitCode !== 0) {
      await cleanup();
      return {
        language,
        dir: '',
        runCmd: '',
        runArgs: [],
        cleanup: noop,
        compileError: compile.stderr.replaceAll(dir + path.sep, '') || 'C++ compilation failed.',
      };
    }
    return { language, dir, runCmd: bin, runArgs: [], cleanup };
  }

  // Real JDK javac path (if installed)
  const src = path.join(dir, 'Main.java');
  await fs.writeFile(src, code, 'utf8');
  const compile = await runIsolatedProcess('javac', ['-encoding', 'UTF-8', src], dir, '', COMPILE_TIMEOUT_MS);
  if (compile.exitCode !== 0) {
    await cleanup();
    return {
      language,
      dir: '',
      runCmd: '',
      runArgs: [],
      cleanup: noop,
      compileError: compile.stderr.replaceAll(dir + path.sep, '') || 'Java compilation failed.',
    };
  }
  return {
    language,
    dir,
    runCmd: 'java',
    runArgs: ['-Xmx128m', '-cp', dir, 'Main'],
    cleanup,
  };
}

export async function executeSingleTest(
  session: CompiledSession,
  stdin: string
): Promise<{ status: RunCodeResult['status']; stdout: string; stderr: string; timeMs: number }> {
  if (session.useJavaVm && session.javaSource !== undefined) {
    const r = runJavaSandbox(session.javaSource, stdin, RUN_TIMEOUT_MS);
    return { status: r.status, stdout: r.stdout, stderr: r.stderr, timeMs: r.timeMs };
  }

  const res = await runIsolatedProcess(session.runCmd, session.runArgs, session.dir, stdin, RUN_TIMEOUT_MS);
  const cleanStderr = res.stderr.replaceAll(session.dir + path.sep, '');

  if (res.timedOut) {
    return {
      status: 'Time Limit Exceeded',
      stdout: res.stdout,
      stderr: 'Time limit exceeded (2.5s). Check for infinite loops or optimize your algorithm.',
      timeMs: res.timeMs,
    };
  }
  if (res.outputLimitExceeded) {
    return {
      status: 'Runtime Error',
      stdout: res.stdout,
      stderr: 'Output limit exceeded (64KB). Ensure you do not print inside an infinite loop.',
      timeMs: res.timeMs,
    };
  }
  if (res.exitCode !== 0 || res.signal) {
    const sigMsg =
      res.signal === 'SIGSEGV'
        ? 'Segmentation Fault (invalid memory access or array out of bounds).'
        : res.signal === 'SIGFPE'
          ? 'Floating Point Exception (division or modulo by zero).'
          : res.signal
            ? `Terminated by signal ${res.signal}.`
            : '';
    return {
      status: 'Runtime Error',
      stdout: res.stdout,
      stderr: [sigMsg, cleanStderr].filter(Boolean).join('\n') || `Exited with code ${res.exitCode}.`,
      timeMs: res.timeMs,
    };
  }

  return { status: 'OK', stdout: res.stdout, stderr: cleanStderr, timeMs: res.timeMs };
}

export async function runCustomCode(
  language: Language,
  code: string,
  stdin: string
): Promise<RunCodeResult> {
  const engines = getEngineLabels();
  const session = await prepareExecution(language, code);
  try {
    if (session.securityError) {
      return {
        status: 'Security Blocked',
        stdout: '',
        stderr: session.securityError,
        executionTimeMs: 0,
        engine: engines[language],
      };
    }
    if (session.compileError) {
      return {
        status: 'Compilation Error',
        stdout: '',
        stderr: session.compileError,
        executionTimeMs: 0,
        engine: engines[language],
      };
    }
    const r = await executeSingleTest(session, stdin);
    return {
      status: r.status,
      stdout: r.stdout,
      stderr: r.stderr,
      executionTimeMs: r.timeMs,
      engine: engines[language],
    };
  } finally {
    await session.cleanup();
  }
}

export function normalizeOutput(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .trim();
}
