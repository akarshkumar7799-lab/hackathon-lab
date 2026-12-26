import vm from 'node:vm';

export interface JavaRunResult {
  status: 'OK' | 'Compilation Error' | 'Runtime Error' | 'Time Limit Exceeded';
  stdout: string;
  stderr: string;
  timeMs: number;
}

function findMatchingBrace(src: string, openIdx: number): number {
  let depth = 0;
  let inStr: string | null = null;
  let inLineCmt = false;
  let inBlockCmt = false;

  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];

    if (inLineCmt) {
      if (ch === '\n') inLineCmt = false;
      continue;
    }
    if (inBlockCmt) {
      if (ch === '*' && next === '/') {
        inBlockCmt = false;
        i++;
      }
      continue;
    }
    if (inStr) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '/' && next === '/') {
      inLineCmt = true;
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockCmt = true;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function checkBalancedSyntax(code: string): string | null {
  const stack: { ch: string; line: number }[] = [];
  let inStr: string | null = null;
  let inLineCmt = false;
  let inBlockCmt = false;
  let line = 1;

  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    const next = code[i + 1];

    if (ch === '\n') {
      line++;
      inLineCmt = false;
      continue;
    }
    if (inLineCmt) continue;
    if (inBlockCmt) {
      if (ch === '*' && next === '/') {
        inBlockCmt = false;
        i++;
      }
      continue;
    }
    if (inStr) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '/' && next === '/') {
      inLineCmt = true;
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockCmt = true;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      continue;
    }
    if (ch === '{' || ch === '(' || ch === '[') {
      stack.push({ ch, line });
    } else if (ch === '}' || ch === ')' || ch === ']') {
      const top = stack.pop();
      const expected = ch === '}' ? '{' : ch === ')' ? '(' : '[';
      if (!top || top.ch !== expected) {
        return `Main.java:${line}: error: unexpected '${ch}' (mismatched bracket)`;
      }
    }
  }
  if (inStr) {
    return `Main.java:${line}: error: unclosed string literal`;
  }
  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1];
    return `Main.java:${unclosed.line}: error: unclosed '${unclosed.ch}'`;
  }
  return null;
}

function stripCommentsAndNormalize(code: string): string {
  // Remove imports and package declarations while preserving line count
  return code
    .replace(/^\s*package\s+[\w.]+;\s*$/gm, '')
    .replace(/^\s*import\s+[\w.*]+;\s*$/gm, '');
}

const PRIMITIVE_TYPES = '(?:int|long|double|float|boolean|char|short|byte|String|Object|var)';
const GENERIC_TYPE = '(?:List|ArrayList|Map|HashMap|LinkedHashMap|TreeMap|Set|HashSet|TreeSet|Stack|Queue|Deque|ArrayDeque|LinkedList|PriorityQueue|StringBuilder|Scanner|BufferedReader|StringTokenizer|InputStreamReader|Comparable|Pair)';

function typeRegex(): string {
  return `(?:${PRIMITIVE_TYPES}|${GENERIC_TYPE}(?:<[^>{};]+>)?|[A-Z][A-Za-z0-9_]*(?:<[^>{};]+>)?)(?:\\s*\\[\\s*\\])*`;
}

function transpileExpressionAndStatements(rawBody: string, classNames: string[]): string {
  let s = rawBody;

  // 1) Replace Java array literals & variable declarations FIRST while original type names are intact
  const tr = typeRegex();
  const userClassAlt = classNames.length ? `|${classNames.join('|')}` : '';
  const allTypes = `(?:(?:${PRIMITIVE_TYPES}|${GENERIC_TYPE}(?:<[^>{};]+>)?${userClassAlt})(?:\\s*\\[\\s*\\])*)`;

  // Enhanced for-each loop: for (Type x : arr)
  const forEachRe = new RegExp(`for\\s*\\(\\s*(?:final\\s+)?${tr}\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*:\\s*([^)]+)\\)`, 'g');
  s = s.replace(forEachRe, 'for (let $1 of __iter($2))');

  // Typed variable declarations with array initializer: int[] a = {1, 2, 3};
  const arrInitRe = new RegExp(`\\b(?:final\\s+)?${tr}\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*=\\s*\\{([^}]*)\\}\\s*;`, 'g');
  s = s.replace(arrInitRe, 'let $1 = [$2];');

  // For-loop initializer: for (int i = 0; ...
  const forVarRe = new RegExp(`for\\s*\\(\\s*(?:final\\s+)?${allTypes}\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*=`, 'g');
  s = s.replace(forVarRe, 'for (let $1 =');

  // Standard multi/single variable declarations: int a = 1, b = 2; or Scanner sc = new Scanner(System.in);
  const varDeclRe = new RegExp(
    `(^|[;{}()]\\s*|\\n\\s*)(?:final\\s+)?${allTypes}\\s+([A-Za-z_][A-Za-z0-9_]*(?:\\s*\\[\\s*\\])?(?:\\s*=\\s*[^;]+)?)(?=\\s*;)`,
    'gm'
  );
  s = s.replace(varDeclRe, (match, pre, decls) => {
    const trimmed = decls.trim();
    if (/^(return|else|new|throw|break|continue|if|while|for|switch|case)\b/.test(trimmed)) return match;
    // Do not rewrite method signatures accidentally
    if (/^\w+\s*\(/.test(trimmed)) return match;
    return `${pre}let ${decls.replace(/\[\s*\]/g, '')}`;
  });

  // 2) Replace System.out calls
  s = s.replace(/System\.out\.println\s*\(/g, '__println(');
  s = s.replace(/System\.out\.print\s*\(/g, '__print(');
  s = s.replace(/System\.out\.printf\s*\(/g, '__printf(');
  s = s.replace(/System\.err\.println\s*\(/g, '__println(');

  // 3) Replace Scanner / BufferedReader creation
  s = s.replace(/new\s+Scanner\s*\(\s*System\.in\s*\)/g, 'new __Scanner(__STDIN)');
  s = s.replace(/new\s+BufferedReader\s*\(\s*new\s+InputStreamReader\s*\(\s*System\.in\s*\)\s*\)/g, 'new __BufferedReader(__STDIN)');
  s = s.replace(/new\s+StringTokenizer\s*\(/g, 'new __StringTokenizer(');

  // 4) Replace Java collections constructors
  s = s.replace(/new\s+ArrayList\s*(?:<[^>]*>)?\s*\(/g, 'new __ArrayList(');
  s = s.replace(/new\s+LinkedList\s*(?:<[^>]*>)?\s*\(/g, 'new __LinkedList(');
  s = s.replace(/new\s+HashMap\s*(?:<[^>]*>)?\s*\(/g, 'new __HashMap(');
  s = s.replace(/new\s+LinkedHashMap\s*(?:<[^>]*>)?\s*\(/g, 'new __HashMap(');
  s = s.replace(/new\s+TreeMap\s*(?:<[^>]*>)?\s*\(/g, 'new __HashMap(');
  s = s.replace(/new\s+HashSet\s*(?:<[^>]*>)?\s*\(/g, 'new __HashSet(');
  s = s.replace(/new\s+TreeSet\s*(?:<[^>]*>)?\s*\(/g, 'new __HashSet(');
  s = s.replace(/new\s+Stack\s*(?:<[^>]*>)?\s*\(/g, 'new __Stack(');
  s = s.replace(/new\s+ArrayDeque\s*(?:<[^>]*>)?\s*\(/g, 'new __LinkedList(');
  s = s.replace(/new\s+PriorityQueue\s*(?:<[^>]*>)?\s*\(/g, 'new __PriorityQueue(');
  s = s.replace(/new\s+StringBuilder\s*\(/g, 'new __StringBuilder(');

  // 5) Static utility classes
  s = s.replace(/Integer\.MAX_VALUE/g, '2147483647');
  s = s.replace(/Integer\.MIN_VALUE/g, '-2147483648');
  s = s.replace(/Long\.MAX_VALUE/g, '9007199254740991');
  s = s.replace(/Long\.MIN_VALUE/g, '-9007199254740991');
  s = s.replace(/Integer\.parseInt\s*\(/g, '__parseInt(');
  s = s.replace(/Long\.parseLong\s*\(/g, '__parseInt(');
  s = s.replace(/Double\.parseDouble\s*\(/g, 'Number(');
  s = s.replace(/Integer\.toString\s*\(/g, 'String(');
  s = s.replace(/String\.valueOf\s*\(/g, 'String(');
  s = s.replace(/Character\.isDigit\s*\(/g, '__isDigit(');
  s = s.replace(/Character\.isLetter\s*\(/g, '__isLetter(');
  s = s.replace(/Character\.isLetterOrDigit\s*\(/g, '__isLetterOrDigit(');
  s = s.replace(/Character\.isUpperCase\s*\(/g, '__isUpper(');
  s = s.replace(/Character\.isLowerCase\s*\(/g, '__isLower(');
  s = s.replace(/Character\.toLowerCase\s*\(/g, '__toLower(');
  s = s.replace(/Character\.toUpperCase\s*\(/g, '__toUpper(');
  s = s.replace(/Arrays\.sort\s*\(/g, '__arraysSort(');
  s = s.replace(/Arrays\.fill\s*\(/g, '__arraysFill(');
  s = s.replace(/Arrays\.copyOf\s*\(/g, '__arraysCopyOf(');
  s = s.replace(/Arrays\.toString\s*\(/g, '__arraysToString(');
  s = s.replace(/Collections\.sort\s*\(/g, '__collectionsSort(');
  s = s.replace(/Collections\.reverse\s*\(/g, '__collectionsReverse(');
  s = s.replace(/Collections\.max\s*\(/g, '__collectionsMax(');
  s = s.replace(/Collections\.min\s*\(/g, '__collectionsMin(');

  // 6) Common Java string/array methods
  s = s.replace(/\.length\s*\(\s*\)/g, '.length');
  s = s.replace(/\.isEmpty\s*\(\s*\)/g, '.__isEmpty()');
  s = s.replace(/\.equals\s*\(/g, '.__equals(');
  s = s.replace(/\.equalsIgnoreCase\s*\(/g, '.__equalsIgnoreCase(');
  s = s.replace(/\.compareTo\s*\(/g, '.__compareTo(');
  s = s.replace(/\.toCharArray\s*\(\s*\)/g, ".split('')");
  s = s.replace(/\.charAt\s*\(/g, '.__charAt(');
  s = s.replace(/\.substring\s*\(/g, '.slice(');
  s = s.replace(/\.toLowerCase\s*\(\s*\)/g, '.toLowerCase()');
  s = s.replace(/\.toUpperCase\s*\(\s*\)/g, '.toUpperCase()');
  s = s.replace(/\.contains\s*\(/g, '.__contains(');
  s = s.replace(/\.indexOf\s*\(/g, '.indexOf(');
  s = s.replace(/\.trim\s*\(\s*\)/g, '.trim()');
  s = s.replace(/\.replaceAll\s*\(/g, '.__replaceAll(');

  // 7) Java casts '(int)' etc.
  s = s.replace(/\(\s*(?:int|long|double|float|char|short|byte)\s*\)\s*/g, (m) => {
    if (/double|float/.test(m)) return 'Number';
    if (/char/.test(m)) return '__toChar';
    return '__toInt';
  });

  // 8) Replace Java array allocations
  s = s.replace(
    /new\s+(?:int|long|double|float|boolean|char|String|[A-Z][A-Za-z0-9_]*)\s*\[([^\]]+)\]\s*\[([^\]]+)\]/g,
    (_, r, c) => `__make2D(${r}, ${c})`
  );
  s = s.replace(
    /new\s+(?:int|long|double|float|boolean|char|String|[A-Z][A-Za-z0-9_]*)\s*\[\s*\]\s*\{([^}]*)\}/g,
    '[$1]'
  );
  s = s.replace(
    /new\s+(?:int|long|double|float|boolean|char|String|[A-Z][A-Za-z0-9_]*)\s*\[([^\]]+)\]/g,
    (_, n) => `__make1D(${n})`
  );

  // 9) Catch blocks & numeric suffixes
  s = s.replace(/catch\s*\(\s*[A-Za-z0-9_.]+\s+([A-Za-z_][A-Za-z0-9_]*)\s*\)/g, 'catch ($1)');
  s = s.replace(/\b(\d+)[Ll]\b/g, '$1');
  s = s.replace(/\b(\d+\.\d+)[FfDd]\b/g, '$1');

  // Handle integer division safely: detect simple (a + b) / 2 or x / y patterns isn't always exact,
  // but we keep exact Math.floor semantics via helper only when safe. Better: preserve native JS division
  // AND add String.prototype.charAt / Array helpers in VM!
  return s;
}

function stripParamTypes(paramsStr: string, classNames: string[]): string {
  if (!paramsStr.trim()) return '';
  return paramsStr
    .split(',')
    .map((p) => {
      const cleaned = p.trim().replace(/\[\s*\]/g, '').replace(/\.\.\./g, ' ');
      const parts = cleaned.split(/\s+/);
      const name = parts[parts.length - 1];
      if (!name) return '';
      if (classNames.includes(name)) return '';
      return name;
    })
    .filter(Boolean)
    .join(', ');
}

interface ParsedClass {
  name: string;
  body: string;
}

function extractClasses(src: string): ParsedClass[] {
  const classes: ParsedClass[] = [];
  const re = /\b(?:public\s+|private\s+|protected\s+|final\s+|static\s+)*class\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s+extends\s+[A-Za-z_][A-Za-z0-9_]*)?(?:\s+implements\s+[^{]+)?\s*\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    const openIdx = src.indexOf('{', m.index);
    const closeIdx = findMatchingBrace(src, openIdx);
    if (closeIdx === -1) break;
    classes.push({
      name: m[1],
      body: src.slice(openIdx + 1, closeIdx),
    });
    re.lastIndex = closeIdx + 1;
  }
  return classes;
}

function qualifyInstanceFields(jsBody: string, fields: string[], params: string): string {
  if (!fields.length) return jsBody;
  const paramSet = new Set(params.split(',').map((p: string) => p.trim()).filter(Boolean));
  const localSet = new Set<string>();
  for (const m of jsBody.matchAll(/\blet\s+([A-Za-z_][A-Za-z0-9_]*)/g)) {
    localSet.add(m[1]);
  }
  let out = jsBody;
  for (const f of fields) {
    if (paramSet.has(f) || localSet.has(f)) continue;
    const re = new RegExp(`(?<!\\.)(?<!\\bthis\\.)\\b${f}\\b(?!\\s*[:])`, 'g');
    out = out.replace(re, `this.${f}`);
  }
  return out;
}

function transpileClassMembers(cls: ParsedClass, allClassNames: string[]): { jsCode: string; hasMain: boolean } {
  const body = cls.body;
  let i = 0;
  const fieldNames: string[] = [];
  const rawMethods: { isStatic: boolean; isCtor: boolean; name: string; params: string; body: string }[] = [];
  const fieldLines: string[] = [];
  let hasMain = false;

  while (i < body.length) {
    while (i < body.length && /\s/.test(body[i])) i++;
    if (i >= body.length) break;

    if (body[i] === '/' && body[i + 1] === '/') {
      while (i < body.length && body[i] !== '\n') i++;
      continue;
    }
    if (body[i] === '/' && body[i + 1] === '*') {
      i += 2;
      while (i < body.length && !(body[i] === '*' && body[i + 1] === '/')) i++;
      i += 2;
      continue;
    }

    let nextSemi = -1;
    let nextBrace = -1;
    for (let j = i; j < body.length; j++) {
      if (body[j] === ';') {
        nextSemi = j;
        break;
      }
      if (body[j] === '{') {
        nextBrace = j;
        break;
      }
    }

    if (nextBrace !== -1 && (nextSemi === -1 || nextBrace < nextSemi)) {
      const header = body.slice(i, nextBrace).trim();
      const closeIdx = findMatchingBrace(body, nextBrace);
      if (closeIdx === -1) break;
      const memberBody = body.slice(nextBrace + 1, closeIdx);
      i = closeIdx + 1;

      if (/\bclass\s+/.test(header)) continue;

      const ctorMatch = header.match(new RegExp(`^(?:public|private|protected)?\\s*${cls.name}\\s*\\(([^)]*)\\)$`));
      if (ctorMatch) {
        const params = stripParamTypes(ctorMatch[1], allClassNames);
        rawMethods.push({ isStatic: false, isCtor: true, name: 'constructor', params, body: memberBody });
        continue;
      }

      const methMatch = header.match(/^(?:(?:public|private|protected|static|final|synchronized)\s+)*[\w<>\[\],\s]+\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)(?:\s+throws\s+[\w,\s]+)?$/);
      if (methMatch) {
        const isStatic = /\bstatic\b/.test(header);
        const mName = methMatch[1];
        const params = stripParamTypes(methMatch[2], allClassNames);
        if (mName === 'main' && isStatic) hasMain = true;
        rawMethods.push({ isStatic, isCtor: false, name: mName, params, body: memberBody });
        continue;
      }
    } else if (nextSemi !== -1) {
      const fieldLine = body.slice(i, nextSemi).trim();
      i = nextSemi + 1;
      const cleaned = fieldLine.replace(/^(?:public|private|protected|static|final)\s+/g, '').replace(/^(?:public|private|protected|static|final)\s+/g, '');
      const isStatic = /\bstatic\b/.test(fieldLine);
      const fm = cleaned.match(/^[A-Za-z_][\w<>\[\],\s]*\s+([A-Za-z_][A-Za-z0-9_]*(?:\s*=\s*.+)?)$/);
      if (fm) {
        let decl = fm[1].trim();
        const fname = decl.split(/[\s=]/)[0].trim();
        if (!isStatic && fname) fieldNames.push(fname);
        if (decl.includes('=')) {
          const eqIdx = decl.indexOf('=');
          const lhs = decl.slice(0, eqIdx).trim();
          const rhs = transpileExpressionAndStatements(decl.slice(eqIdx + 1).trim(), allClassNames);
          decl = `${lhs} = ${rhs}`;
        }
        fieldLines.push(`${isStatic ? 'static ' : ''}${decl};`);
      }
    } else {
      break;
    }
  }

  const members: string[] = [...fieldLines];
  for (const m of rawMethods) {
    let jsBody = transpileExpressionAndStatements(m.body, allClassNames);
    if (!m.isStatic) {
      jsBody = qualifyInstanceFields(jsBody, fieldNames, m.params);
    }
    if (m.isCtor) members.push(`constructor(${m.params}) {\n${jsBody}\n}`);
    else members.push(`${m.isStatic ? 'static ' : ''}${m.name}(${m.params}) {\n${jsBody}\n}`);
  }

  const jsCode = `class ${cls.name} {\n${members.join('\n')}\n}`;
  return { jsCode, hasMain };
}

function createSandboxRuntime(stdin: string) {
  let stdout = '';
  const MAX_OUT = 65536;
  const appendOut = (s: string) => {
    if (stdout.length + s.length > MAX_OUT) {
      throw new Error('Output Limit Exceeded (max 64KB)');
    }
    stdout += s;
  };

  const formatVal = (v: unknown): string => {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (typeof v === 'number') {
      if (Object.is(v, -0)) return '0';
      return String(v);
    }
    if (Array.isArray(v)) return '[' + v.map(formatVal).join(', ') + ']';
    if (typeof v === 'object' && v && 'toString' in v && typeof (v as { toString: () => string }).toString === 'function') {
      return (v as { toString: () => string }).toString();
    }
    return String(v);
  };

  class __Scanner {
    private tokens: string[];
    private pos = 0;
    private lines: string[];
    private linePos = 0;
    constructor(input: string) {
      this.tokens = input.trim().length ? input.trim().split(/\s+/) : [];
      this.lines = input.replace(/\r\n/g, '\n').split('\n');
    }
    hasNext() {
      return this.pos < this.tokens.length;
    }
    hasNextInt() {
      return this.pos < this.tokens.length && /^-?\d+$/.test(this.tokens[this.pos]);
    }
    hasNextLine() {
      return this.linePos < this.lines.length;
    }
    next() {
      if (this.pos >= this.tokens.length) throw new Error('NoSuchElementException: no more input tokens');
      return this.tokens[this.pos++];
    }
    nextInt() {
      const t = this.next();
      const n = parseInt(t, 10);
      if (Number.isNaN(n)) throw new Error(`InputMismatchException: expected int, got "${t}"`);
      return n;
    }
    nextLong() {
      return this.nextInt();
    }
    nextDouble() {
      const t = this.next();
      const n = parseFloat(t);
      if (Number.isNaN(n)) throw new Error(`InputMismatchException: expected double, got "${t}"`);
      return n;
    }
    nextLine() {
      // Align line position if tokens were consumed first
      if (this.linePos < this.lines.length) {
        return this.lines[this.linePos++];
      }
      return '';
    }
    close() {}
  }

  class __BufferedReader {
    private lines: string[];
    private idx = 0;
    constructor(input: string) {
      this.lines = input.replace(/\r\n/g, '\n').split('\n');
      if (this.lines.length && this.lines[this.lines.length - 1] === '') this.lines.pop();
    }
    readLine() {
      if (this.idx >= this.lines.length) return null;
      return this.lines[this.idx++];
    }
  }

  class __StringTokenizer {
    private tokens: string[];
    private idx = 0;
    constructor(line: string, delim = ' \t\n\r') {
      const escaped = delim.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      this.tokens = (line || '').split(new RegExp(`[${escaped}]+`)).filter(Boolean);
    }
    hasMoreTokens() {
      return this.idx < this.tokens.length;
    }
    nextToken() {
      if (this.idx >= this.tokens.length) throw new Error('NoSuchElementException');
      return this.tokens[this.idx++];
    }
    countTokens() {
      return Math.max(0, this.tokens.length - this.idx);
    }
  }

  class __ArrayList extends Array {
    constructor(arg?: unknown) {
      super();
      if (Array.isArray(arg)) this.push(...arg);
      else if (arg instanceof __HashSet) this.push(...arg.toArray());
    }
    add(x: unknown, y?: unknown) {
      if (y !== undefined && typeof x === 'number') {
        this.splice(x, 0, y);
      } else {
        this.push(x);
      }
      return true;
    }
    get(i: number) {
      if (i < 0 || i >= this.length) throw new Error(`IndexOutOfBoundsException: Index ${i} out of bounds for length ${this.length}`);
      return this[i];
    }
    set(i: number, val: unknown) {
      if (i < 0 || i >= this.length) throw new Error(`IndexOutOfBoundsException: Index ${i}`);
      const prev = this[i];
      this[i] = val;
      return prev;
    }
    remove(i: number) {
      return this.splice(i, 1)[0];
    }
    size() {
      return this.length;
    }
    __isEmpty() {
      return this.length === 0;
    }
    __contains(x: unknown) {
      return this.includes(x);
    }
    clear() {
      this.length = 0;
    }
    toString() {
      return '[' + this.map(formatVal).join(', ') + ']';
    }
  }

  class __LinkedList extends __ArrayList {
    addLast(x: unknown) { this.push(x); }
    addFirst(x: unknown) { this.unshift(x); }
    offer(x: unknown) { this.push(x); return true; }
    poll() { return this.shift(); }
    peek() { return this[0]; }
    removeFirst() { return this.shift(); }
    removeLast() { return this.pop(); }
  }

  class __Stack extends Array {
    push(x: unknown) { return super.push(x); }
    pop() {
      if (this.length === 0) throw new Error('EmptyStackException');
      return super.pop();
    }
    peek() {
      if (this.length === 0) throw new Error('EmptyStackException');
      return this[this.length - 1];
    }
    empty() { return this.length === 0; }
    __isEmpty() { return this.length === 0; }
    size() { return this.length; }
  }

  class __PriorityQueue {
    private items: number[] = [];
    private cmp: (a: number, b: number) => number;
    constructor(cmp?: (a: number, b: number) => number) {
      this.cmp = cmp || ((a, b) => a - b);
    }
    add(x: number) { this.items.push(x); this.items.sort(this.cmp); return true; }
    offer(x: number) { return this.add(x); }
    poll() { return this.items.shift(); }
    peek() { return this.items[0]; }
    size() { return this.items.length; }
    __isEmpty() { return this.items.length === 0; }
  }

  class __HashMap {
    private inner = new Map<unknown, unknown>();
    get(k: unknown) { return this.inner.get(k); }
    set(k: unknown, v: unknown) { this.inner.set(k, v); return this; }
    has(k: unknown) { return this.inner.has(k); }
    delete(k: unknown) { return this.inner.delete(k); }
    clear() { this.inner.clear(); }
    put(k: unknown, v: unknown) { this.inner.set(k, v); return v; }
    containsKey(k: unknown) { return this.inner.has(k); }
    containsValue(v: unknown) {
      for (const val of this.inner.values()) if (val === v) return true;
      return false;
    }
    getOrDefault(k: unknown, def: unknown) { return this.inner.has(k) ? this.inner.get(k) : def; }
    keySet() { return Array.from(this.inner.keys()); }
    entrySet() { return Array.from(this.inner.entries()); }
    remove(k: unknown) { const v = this.inner.get(k); this.inner.delete(k); return v; }
    size() { return this.inner.size; }
    __isEmpty() { return this.inner.size === 0; }
    [Symbol.iterator]() { return this.inner[Symbol.iterator](); }
  }

  class __HashSet {
    private inner = new Set<unknown>();
    add(x: unknown) { this.inner.add(x); return true; }
    has(x: unknown) { return this.inner.has(x); }
    contains(x: unknown) { return this.inner.has(x); }
    __contains(x: unknown) { return this.inner.has(x); }
    remove(x: unknown) { return this.inner.delete(x); }
    clear() { this.inner.clear(); }
    size() { return this.inner.size; }
    __isEmpty() { return this.inner.size === 0; }
    toArray() { return Array.from(this.inner); }
    [Symbol.iterator]() { return this.inner[Symbol.iterator](); }
  }

  class __StringBuilder {
    private buf: string;
    constructor(init = '') {
      this.buf = String(init);
    }
    append(x: unknown) {
      this.buf += formatVal(x);
      return this;
    }
    reverse() {
      this.buf = this.buf.split('').reverse().join('');
      return this;
    }
    deleteCharAt(i: number) {
      this.buf = this.buf.slice(0, i) + this.buf.slice(i + 1);
      return this;
    }
    toString() {
      return this.buf;
    }
    get length() {
      return this.buf.length;
    }
    __charAt(i: number) {
      return this.buf[i];
    }
  }

  // Prototype shims inside sandbox realm ONLY (applied cleanly during vm exec)
  const bootstrap = `
    String.prototype.__isEmpty = function() { return this.length === 0; };
    String.prototype.__equals = function(o) { return String(this) === String(o); };
    String.prototype.__equalsIgnoreCase = function(o) { return String(this).toLowerCase() === String(o).toLowerCase(); };
    String.prototype.__compareTo = function(o) { return String(this) < String(o) ? -1 : (String(this) > String(o) ? 1 : 0); };
    String.prototype.__charAt = function(i) { return this.charAt(i); };
    String.prototype.__contains = function(s) { return this.includes(String(s)); };
    String.prototype.__replaceAll = function(re, r) { return this.replace(new RegExp(re, 'g'), r); };
    Number.prototype.__equals = function(o) { return Number(this) === Number(o); };
    Array.prototype.__isEmpty = function() { return this.length === 0; };
    Array.prototype.__contains = function(x) { return this.includes(x); };
  `;

  const sandbox: Record<string, unknown> = {
    __STDIN: stdin,
    __Scanner,
    __BufferedReader,
    __StringTokenizer,
    __ArrayList,
    __LinkedList,
    __Stack,
    __PriorityQueue,
    __HashMap,
    __HashSet,
    __StringBuilder,
    __println: (v?: unknown) => appendOut((v === undefined ? '' : formatVal(v)) + '\n'),
    __print: (v?: unknown) => appendOut(v === undefined ? '' : formatVal(v)),
    __printf: (fmt: string, ...args: unknown[]) => {
      let idx = 0;
      const out = String(fmt).replace(/%(-?\d*(?:\.\d+)?)([dfsc])/g, (_, spec, type) => {
        const val = args[idx++];
        if (type === 'd') return String(Math.trunc(Number(val)));
        if (type === 'f') {
          const decMatch = spec.match(/\.(\d+)/);
          const dec = decMatch ? parseInt(decMatch[1], 10) : 6;
          return Number(val).toFixed(dec);
        }
        return formatVal(val);
      });
      appendOut(out);
    },
    __parseInt: (s: unknown) => {
      const n = parseInt(String(s).trim(), 10);
      if (Number.isNaN(n)) throw new Error(`NumberFormatException: For input string: "${s}"`);
      return n;
    },
    __toInt: (v: unknown) => {
      if (typeof v === 'string' && v.length === 1) return v.charCodeAt(0);
      return Math.trunc(Number(v));
    },
    __toChar: (v: unknown) => {
      if (typeof v === 'number') return String.fromCharCode(v);
      return String(v);
    },
    __isDigit: (c: string) => /^[0-9]$/.test(String(c)),
    __isLetter: (c: string) => /^[a-zA-Z]$/.test(String(c)),
    __isLetterOrDigit: (c: string) => /^[a-zA-Z0-9]$/.test(String(c)),
    __isUpper: (c: string) => /^[A-Z]$/.test(String(c)),
    __isLower: (c: string) => /^[a-z]$/.test(String(c)),
    __toLower: (c: string) => String(c).toLowerCase(),
    __toUpper: (c: string) => String(c).toUpperCase(),
    __make1D: (n: number) => new Array(Math.max(0, Math.min(200000, Math.trunc(n)))).fill(0),
    __make2D: (r: number, c: number) =>
      Array.from({ length: Math.max(0, Math.min(2000, Math.trunc(r))) }, () =>
        new Array(Math.max(0, Math.min(2000, Math.trunc(c)))).fill(0)
      ),
    __iter: (x: unknown) => {
      if (Array.isArray(x)) return x;
      if (x instanceof Set || x instanceof Map) return Array.from(x);
      if (typeof x === 'string') return x.split('');
      return [];
    },
    __arraysSort: (arr: unknown[]) => {
      if (Array.isArray(arr)) {
        arr.sort((a, b) => {
          if (typeof a === 'number' && typeof b === 'number') return a - b;
          return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
        });
      }
    },
    __arraysFill: (arr: unknown[], val: unknown) => {
      if (Array.isArray(arr)) arr.fill(val);
    },
    __arraysCopyOf: (arr: unknown[], len: number) => arr.slice(0, len),
    __arraysToString: (arr: unknown[]) => '[' + arr.map(formatVal).join(', ') + ']',
    __collectionsSort: (arr: unknown[]) => {
      if (Array.isArray(arr)) {
        arr.sort((a, b) => {
          if (typeof a === 'number' && typeof b === 'number') return a - b;
          return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
        });
      }
    },
    __collectionsReverse: (arr: unknown[]) => {
      if (Array.isArray(arr)) arr.reverse();
    },
    __collectionsMax: (arr: number[]) => Math.max(...arr),
    __collectionsMin: (arr: number[]) => Math.min(...arr),
    getStdout: () => stdout,
    bootstrap,
  };

  return sandbox;
}

export function runJavaSandbox(sourceCode: string, stdin: string, timeoutMs = 1500): JavaRunResult {
  const start = Date.now();
  const syntaxErr = checkBalancedSyntax(sourceCode);
  if (syntaxErr) {
    return { status: 'Compilation Error', stdout: '', stderr: syntaxErr, timeMs: Date.now() - start };
  }

  // Block unsafe Java APIs
  const blocked = /\b(Runtime\.getRuntime|ProcessBuilder|java\.io\.File|java\.net\.|java\.nio\.file|Class\.forName|System\.exit|Thread\.)\b/;
  if (blocked.test(sourceCode)) {
    return {
      status: 'Compilation Error',
      stdout: '',
      stderr: 'Security error: restricted system, file, or network API is not allowed in the sandbox.',
      timeMs: Date.now() - start,
    };
  }

  const normalized = stripCommentsAndNormalize(sourceCode);
  const classes = extractClasses(normalized);
  if (classes.length === 0) {
    return {
      status: 'Compilation Error',
      stdout: '',
      stderr: 'Main.java:1: error: missing class declaration (expected `public class Main`)',
      timeMs: Date.now() - start,
    };
  }

  const classNames = classes.map((c) => c.name);
  let mainClass = '';
  const jsClasses: string[] = [];

  for (const cls of classes) {
    const res = transpileClassMembers(cls, classNames);
    jsClasses.push(res.jsCode);
    if (res.hasMain) mainClass = cls.name;
  }

  if (!mainClass) {
    return {
      status: 'Compilation Error',
      stdout: '',
      stderr: 'Main.java: error: Main method not found. Define `public static void main(String[] args)`.',
      timeMs: Date.now() - start,
    };
  }

  // Bind static method names inside mainClass directly as helper calls so recursion / bare calls work
  const mainMethodsMatch = [...(classes.find((c) => c.name === mainClass)?.body || '').matchAll(/\bstatic\s+[\w<>\[\],\s]+\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/g)];
  const staticAliases = mainMethodsMatch
    .map((m) => m[1])
    .filter((n) => n !== 'main')
    .map((n) => `const ${n} = (...a) => ${mainClass}.${n}(...a);`)
    .join('\n');

  const program = `
    ${jsClasses.join('\n\n')}
    ${staticAliases}
    ${mainClass}.main([]);
  `;

  try {
    const runtime = createSandboxRuntime(stdin);
    const context = vm.createContext(runtime, { codeGeneration: { strings: false, wasm: false } });
    vm.runInContext(runtime.bootstrap as string, context, { timeout: 300 });
    vm.runInContext(program, context, { timeout: timeoutMs });
    return {
      status: 'OK',
      stdout: (runtime.getStdout as () => string)(),
      stderr: '',
      timeMs: Date.now() - start,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/Script execution timed out/i.test(msg)) {
      return {
        status: 'Time Limit Exceeded',
        stdout: '',
        stderr: `Execution timed out after ${timeoutMs}ms (possible infinite loop or overly slow complexity).`,
        timeMs: Date.now() - start,
      };
    }
    if (err instanceof SyntaxError) {
      return {
        status: 'Compilation Error',
        stdout: '',
        stderr: `Main.java: syntax error near ${msg}`,
        timeMs: Date.now() - start,
      };
    }
    return {
      status: 'Runtime Error',
      stdout: '',
      stderr: msg,
      timeMs: Date.now() - start,
    };
  }
}
