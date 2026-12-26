import type { Language } from '../types';

export interface CodeToken {
  type: 'plain' | 'kw' | 'type' | 'str' | 'num' | 'cmt' | 'fn' | 'prep';
  text: string;
}

const KEYWORDS: Record<Language, Set<string>> = {
  c: new Set([
    'auto', 'break', 'case', 'const', 'continue', 'default', 'do', 'else', 'enum',
    'extern', 'for', 'goto', 'if', 'inline', 'register', 'restrict', 'return',
    'sizeof', 'static', 'struct', 'switch', 'typedef', 'union', 'volatile', 'while',
  ]),
  cpp: new Set([
    'alignas', 'auto', 'bool', 'break', 'case', 'catch', 'class', 'const', 'constexpr',
    'continue', 'default', 'delete', 'do', 'else', 'enum', 'explicit', 'false', 'for',
    'friend', 'if', 'inline', 'mutable', 'namespace', 'new', 'noexcept', 'nullptr',
    'operator', 'override', 'private', 'protected', 'public', 'return', 'sizeof',
    'static', 'struct', 'switch', 'template', 'this', 'throw', 'true', 'try', 'typedef',
    'typename', 'using', 'virtual', 'while',
  ]),
  python: new Set([
    'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del',
    'elif', 'else', 'except', 'False', 'finally', 'for', 'from', 'global', 'if', 'import',
    'in', 'is', 'lambda', 'None', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return',
    'True', 'try', 'while', 'with', 'yield',
  ]),
  java: new Set([
    'abstract', 'boolean', 'break', 'byte', 'case', 'catch', 'class', 'continue', 'default',
    'do', 'else', 'enum', 'extends', 'false', 'final', 'finally', 'for', 'if', 'implements',
    'import', 'instanceof', 'interface', 'new', 'null', 'package', 'private', 'protected',
    'public', 'return', 'static', 'super', 'switch', 'synchronized', 'this', 'throw', 'throws',
    'true', 'try', 'var', 'void', 'while',
  ]),
};

const TYPES: Record<Language, Set<string>> = {
  c: new Set(['int', 'long', 'short', 'char', 'float', 'double', 'void', 'signed', 'unsigned', 'size_t', 'FILE']),
  cpp: new Set([
    'int', 'long', 'short', 'char', 'float', 'double', 'void', 'signed', 'unsigned', 'size_t',
    'string', 'vector', 'map', 'set', 'unordered_map', 'unordered_set', 'stack', 'queue', 'pair', 'deque',
  ]),
  python: new Set(['int', 'float', 'str', 'bool', 'list', 'dict', 'set', 'tuple', 'range', 'len', 'print', 'input', 'map', 'sum', 'max', 'min', 'sorted', 'enumerate', 'abs']),
  java: new Set([
    'int', 'long', 'short', 'char', 'float', 'double', 'boolean', 'String', 'Object', 'Integer',
    'Long', 'Double', 'Character', 'Boolean', 'Scanner', 'System', 'Math', 'Arrays', 'Collections',
    'ArrayList', 'HashMap', 'HashSet', 'Stack', 'Queue', 'LinkedList', 'StringBuilder', 'BufferedReader',
  ]),
};

export function tokenizeCode(code: string, language: Language): CodeToken[] {
  const tokens: CodeToken[] = [];
  const kws = KEYWORDS[language];
  const types = TYPES[language];
  const len = code.length;
  let i = 0;

  const push = (type: CodeToken['type'], text: string) => {
    if (!text) return;
    if (tokens.length > 0 && tokens[tokens.length - 1].type === type) {
      tokens[tokens.length - 1].text += text;
    } else {
      tokens.push({ type, text });
    }
  };

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];

    // Line comments
    if (language === 'python' && ch === '#') {
      let j = i;
      while (j < len && code[j] !== '\n') j++;
      push('cmt', code.slice(i, j));
      i = j;
      continue;
    }
    if (language !== 'python' && ch === '/' && next === '/') {
      let j = i;
      while (j < len && code[j] !== '\n') j++;
      push('cmt', code.slice(i, j));
      i = j;
      continue;
    }
    // Block comments
    if (language !== 'python' && ch === '/' && next === '*') {
      let j = i + 2;
      while (j < len && !(code[j] === '*' && code[j + 1] === '/')) j++;
      j = Math.min(len, j + 2);
      push('cmt', code.slice(i, j));
      i = j;
      continue;
    }
    // Preprocessor directives in C/C++
    if ((language === 'c' || language === 'cpp') && ch === '#') {
      let j = i;
      while (j < len && code[j] !== '\n') j++;
      push('prep', code.slice(i, j));
      i = j;
      continue;
    }
    // Strings / chars
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      while (j < len) {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code[j] === quote) {
          j++;
          break;
        }
        if (code[j] === '\n') break;
        j++;
      }
      push('str', code.slice(i, j));
      i = j;
      continue;
    }
    // Numbers
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < len && /[0-9a-fA-FxX._LlFf]/.test(code[j])) j++;
      push('num', code.slice(i, j));
      i = j;
      continue;
    }
    // Identifiers / keywords / function calls
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < len && /[A-Za-z0-9_]/.test(code[j])) j++;
      const word = code.slice(i, j);
      if (kws.has(word)) {
        push('kw', word);
      } else if (types.has(word)) {
        push('type', word);
      } else {
        // Peek for '(' to color function names
        let k = j;
        while (k < len && (code[k] === ' ' || code[k] === '\t')) k++;
        if (code[k] === '(') push('fn', word);
        else push('plain', word);
      }
      i = j;
      continue;
    }
    // Punctuation / whitespace
    push('plain', ch);
    i++;
  }

  return tokens;
}

export function tokenClass(type: CodeToken['type']): string {
  switch (type) {
    case 'kw': return 'tok-kw';
    case 'type': return 'tok-type';
    case 'str': return 'tok-str';
    case 'num': return 'tok-num';
    case 'cmt': return 'tok-cmt';
    case 'fn': return 'tok-fn';
    case 'prep': return 'tok-prep';
    default: return 'text-[#e6ecf8]';
  }
}
