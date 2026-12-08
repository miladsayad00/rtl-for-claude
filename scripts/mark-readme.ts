// Dogfooding: GitHub renders README paragraphs with dir="auto" (first-letter
// rule), so RTL paragraphs that start with an English word come out LTR.
// This inserts the same invisible RLM marks the Claude Code plugin uses into
// every RTL section of README.md. Idempotent. Run: node scripts/mark-readme.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { markMarkdown } from '../core/bidi.ts';

const file = new URL('../README.md', import.meta.url);
const text = readFileSync(file, 'utf8');
const start = text.indexOf('<div dir="rtl">');
if (start >= 0) writeFileSync(file, text.slice(0, start) + markMarkdown(text.slice(start)));
