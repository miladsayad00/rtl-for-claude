/**
 * rtl-for-claude core: paragraph-direction detection for mixed RTL/LTR text.
 *
 * Why not the browser's `dir="auto"`? It uses the Unicode "first strong
 * character" rule (UAX #9, P2/P3): a Persian sentence that happens to start
 * with an English word ("React یک کتابخانه است") is laid out left-to-right.
 *
 * This module instead decides per paragraph by *weighted word share*:
 *   1. strip what carries no language: code spans, URLs, e-mails, paths,
 *      markdown/HTML syntax, emoji, numbers;
 *   2. count words per script (Arabic, Hebrew, Syriac, Thaana, N'Ko, Adlam,
 *      ... = RTL; any other letter = LTR) using Unicode Script properties;
 *   3. RTL wins once its share reaches a threshold (default 30%), because in
 *      technical Persian the grammar words are Persian while many nouns are
 *      English; a single Persian word inside an English sentence does not flip it;
 *   4. paragraphs with no letters at all (numbers, symbols, code) are
 *      "neutral" and inherit the direction of their context.
 *
 * Generated copies of this file live in the Claude Code plugin and the browser
 * extension; edit this one and run `node scripts/build.mjs`.
 */

export type Dir = 'rtl' | 'ltr' | 'neutral';

export interface DetectOptions {
  /** Minimum share of RTL words for a paragraph to be RTL. Default 0.3. */
  threshold?: number;
}

export interface Analysis {
  dir: Dir;
  rtlWords: number;
  ltrWords: number;
  /** rtlWords / (rtlWords + ltrWords), 0 when there are no words. */
  ratio: number;
}

/** Right-to-left scripts, by Unicode Script property. */
const RTL_SCRIPT =
  '\\p{Script=Arabic}\\p{Script=Hebrew}\\p{Script=Syriac}\\p{Script=Thaana}' +
  '\\p{Script=Nko}\\p{Script=Samaritan}\\p{Script=Mandaic}\\p{Script=Adlam}' +
  '\\p{Script=Hanifi_Rohingya}\\p{Script=Mende_Kikakui}\\p{Script=Yezidi}' +
  '\\p{Script=Old_Persian}\\p{Script=Avestan}\\p{Script=Imperial_Aramaic}' +
  '\\p{Script=Nabataean}\\p{Script=Palmyrene}\\p{Script=Phoenician}';

const RTL_CHAR = new RegExp(`[${RTL_SCRIPT}]`, 'u');
/** A word: a run of letters/marks (ZWNJ U+200C joins Persian half-spaced words). */
const WORD = /[\p{L}\p{M}‌‍]+/gu;
/** Any letter that is not RTL counts as LTR (Latin, Cyrillic, Greek, CJK...). */
const LETTER = /\p{L}/u;

/** Things that carry no language signal and are removed before counting. */
const NOISE: RegExp[] = [
  /```[\s\S]*?```/g, // fenced code inside a single string
  /`[^`\n]*`/g, // inline code
  /<[^>\n]+>/g, // HTML tags / autolinks
  /\]\([^)\s]*\)/g, // markdown link targets: [text](url)
  /\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, // URLs
  /\bwww\.\S+/gi,
  /[\w.+-]+@[\w-]+\.[\w.-]+/g, // e-mail
  /(?:[A-Za-z]:)?(?:[\\/][\w.-]+){2,}[\\/]?/g, // file paths
  /\b[\w-]+\.(?:ts|tsx|js|jsx|mjs|cjs|json|md|py|rb|go|rs|java|kt|cs|cpp|c|h|css|scss|html|yml|yaml|toml|sh|ps1|sql|txt)\b/gi, // file names
  /\p{Extended_Pictographic}/gu, // emoji
];

/** Removes code, links and other language-free noise from a paragraph. */
export function stripNoise(text: string): string {
  let out = text;
  for (const re of NOISE) out = out.replace(re, ' ');
  return out;
}

/** True when the string contains at least one RTL-script character. */
export function hasRtl(text: string): boolean {
  return RTL_CHAR.test(text);
}

/** Analyses one paragraph (or any run of text) and returns its direction. */
export function analyze(text: string, opts: DetectOptions = {}): Analysis {
  const threshold = opts.threshold ?? 0.3;
  const clean = stripNoise(text);
  let rtlWords = 0;
  let ltrWords = 0;
  for (const m of clean.matchAll(WORD)) {
    const w = m[0];
    if (RTL_CHAR.test(w)) rtlWords++;
    else if (LETTER.test(w)) ltrWords++;
  }
  const total = rtlWords + ltrWords;
  const ratio = total ? rtlWords / total : 0;
  let dir: Dir;
  if (total === 0) dir = 'neutral';
  else if (rtlWords > 0 && ratio >= threshold) dir = 'rtl';
  else dir = 'ltr';
  return { dir, rtlWords, ltrWords, ratio };
}

/** Shorthand for `analyze(text).dir`. */
export function detect(text: string, opts?: DetectOptions): Dir {
  return analyze(text, opts).dir;
}

/**
 * Direction for a group of paragraphs (a whole message, list or table),
 * weighted by word counts. Returns 'neutral' when nothing has letters.
 */
export function dominant(parts: Iterable<string>, opts: DetectOptions = {}): Dir {
  let rtl = 0;
  let ltr = 0;
  for (const p of parts) {
    const a = analyze(p, opts);
    rtl += a.rtlWords;
    ltr += a.ltrWords;
  }
  const total = rtl + ltr;
  if (!total) return 'neutral';
  return rtl / total >= (opts.threshold ?? 0.3) ? 'rtl' : 'ltr';
}

// ---------------------------------------------------------------------------
// Markdown: invisible direction marks
// ---------------------------------------------------------------------------

/** U+200F RIGHT-TO-LEFT MARK: an invisible strong RTL character. */
export const RLM = '‏';
/** U+200E LEFT-TO-RIGHT MARK. */
export const LRM = '‎';

/**
 * Markdown block prefix that must stay at the start of the line: indentation,
 * blockquote markers, list bullets / numbers, task boxes, heading hashes.
 */
const BLOCK_PREFIX =
  /^(\s*(?:>\s?)*\s*(?:(?:[-*+]|\d{1,9}[.)])\s+(?:\[[ xX]\]\s+)?)?(?:#{1,6}\s+)?)/;
const FENCE = /^\s*(`{3,}|~{3,})/;
const TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const HR = /^\s*([-*_])(\s*\1){2,}\s*$/;

/**
 * Makes RTL paragraphs of a markdown string render right-to-left in any
 * renderer that uses the first-strong rule (`dir="auto"`, `unicode-bidi:
 * plaintext`, bidi-aware terminals), without touching the visible text:
 * an RLM is inserted after each RTL line's block prefix (so lists, headings
 * and quotes keep parsing) and at the start of each RTL table cell.
 *
 * Code fences, math blocks, HTML blocks, rules and table separators are left
 * alone. Neutral lines (numbers only) follow the message's dominant direction.
 * The function is idempotent.
 */
export function markMarkdown(md: string, opts: DetectOptions = {}): string {
  if (!hasRtl(md)) return md; // fast path: nothing to do for LTR-only text
  const lines = md.split('\n');

  // Pass 1: find code / math regions and the message's dominant direction.
  const skip = new Array<boolean>(lines.length).fill(false);
  const prose: string[] = [];
  let fence: string | null = null;
  let math = false;
  lines.forEach((line, i) => {
    const f = FENCE.exec(line);
    if (fence) {
      skip[i] = true;
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && line.trim() === f[1]) fence = null;
      return;
    }
    if (f) {
      fence = f[1];
      skip[i] = true;
      return;
    }
    if (line.trim() === '$$') {
      math = !math;
      skip[i] = true;
      return;
    }
    if (math) {
      skip[i] = true;
      return;
    }
    prose.push(line);
  });
  const messageDir = dominant(prose, opts);

  // Pass 2: insert marks.
  return lines
    .map((line, i) => {
      if (skip[i] || !line.trim()) return line;
      if (HR.test(line) || TABLE_SEP.test(line)) return line;
      if (/^\s*</.test(line)) return line; // raw HTML block
      if (/^\s*\|/.test(line)) return markTableRow(line, messageDir, opts);
      const prefix = BLOCK_PREFIX.exec(line)?.[1] ?? '';
      const body = line.slice(prefix.length);
      if (!body.trim() || body.startsWith(RLM)) return line;
      let d = detect(body, opts);
      if (d === 'neutral') d = messageDir;
      return d === 'rtl' ? prefix + RLM + body : line;
    })
    .join('\n');
}

function markTableRow(line: string, messageDir: Dir, opts: DetectOptions): string {
  // Split on unescaped pipes, keeping them.
  const parts = line.split(/(?<!\\)\|/);
  return parts
    .map((cell, idx) => {
      if (idx === 0 || idx === parts.length - 1) return cell; // outside the pipes
      if (!cell.trim()) return cell;
      const lead = /^\s*/.exec(cell)![0];
      const body = cell.slice(lead.length);
      if (body.startsWith(RLM)) return cell;
      let d = detect(body, opts);
      if (d === 'neutral') d = messageDir;
      return d === 'rtl' ? lead + RLM + body : cell;
    })
    .join('|');
}
