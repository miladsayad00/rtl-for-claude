// Run: node --test core/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detect, dominant, markMarkdown, RLM } from './bidi.ts';

const cases: Array<[string, 'rtl' | 'ltr' | 'neutral']> = [
  ['سلام، حالت چطوره؟', 'rtl'],
  ['React یک کتابخانه برای ساخت رابط کاربری است', 'rtl'],
  ['Claude Code یه ابزار خیلی خوبه', 'rtl'],
  ['`npm install` رو اجرا کن و بعد سرور رو بالا بیار', 'rtl'],
  ['Run `npm install` و بعد Docker Compose رو up کن', 'rtl'],
  ['از useEffect و React Server Components استفاده کن', 'rtl'],
  ['فایل src/components/Header.tsx رو باز کن', 'rtl'],
  ['https://example.com/a/b رو ببین', 'rtl'],
  ['The word سلام means hello', 'ltr'],
  ['Hello world, this is plain English.', 'ltr'],
  ['שלום עולם, זה טקסט בעברית', 'rtl'],
  ['مرحبا بالعالم', 'rtl'],
  ['۱۲۳۴ - 5678', 'neutral'],
  ['`const x = 1`', 'neutral'],
  ['🚀🔥', 'neutral'],
  ['نیم‌فاصله‌ها باید یک کلمه حساب شوند API', 'rtl'],
];

for (const [text, want] of cases) {
  test(`detect: ${text}`, () => assert.equal(detect(text), want));
}

test('dominant weighs words across paragraphs', () => {
  assert.equal(dominant(['این یک متن فارسی طولانی است', 'OK']), 'rtl');
  assert.equal(dominant(['A long English paragraph here', 'بله']), 'ltr');
});

test('markMarkdown leaves LTR-only text untouched', () => {
  const md = '# Title\n\n- one\n- two\n\n```js\nconst a = 1\n```';
  assert.equal(markMarkdown(md), md);
});

test('markMarkdown keeps block syntax and skips code', () => {
  const md = [
    '## React چیه؟',
    '',
    'React یک کتابخانه است.',
    '',
    '- Node.js رو نصب کن',
    '1. `npm i` بزن',
    '> Note: این مهمه',
    '- [ ] Task فارسی',
    '',
    '```bash',
    'echo "سلام"',
    '```',
    '',
    '| ستون | Column |',
    '|---|---|',
    '| مقدار | value |',
    '',
    '2024',
    '---',
  ].join('\n');
  const out = markMarkdown(md).split('\n');
  assert.equal(out[0], `## ${RLM}React چیه؟`);
  assert.equal(out[2], `${RLM}React یک کتابخانه است.`);
  assert.equal(out[4], `- ${RLM}Node.js رو نصب کن`);
  assert.equal(out[5], `1. ${RLM}\`npm i\` بزن`);
  assert.equal(out[6], `> ${RLM}Note: این مهمه`);
  assert.equal(out[7], `- [ ] ${RLM}Task فارسی`);
  assert.equal(out[10], 'echo "سلام"'); // inside fence: untouched
  assert.equal(out[13], `| ${RLM}ستون | Column |`);
  assert.equal(out[14], '|---|---|');
  assert.equal(out[15], `| ${RLM}مقدار | value |`);
  assert.equal(out[17], `${RLM}2024`); // neutral follows the RTL message
  assert.equal(out[18], '---');
});

test('markMarkdown is idempotent', () => {
  const md = 'Claude یه مدل زبانی است\n- item فارسی';
  const once = markMarkdown(md);
  assert.equal(markMarkdown(once), once);
});

// Every right-to-left language the detector should recognise.
const languages: Array<[string, string]> = [
  ['Urdu', 'Claude ایک بہت اچھا ماڈل ہے'],
  ['Pashto', 'Docker څنګه نصب کړم؟'],
  ['Kurdish (Sorani)', 'Python زمانێکی بەرنامەسازییە'],
  ['Sindhi', 'GitHub تي ڪوڊ رکو'],
  ['Uyghur', 'Linux ناھايىتى ياخشى سىستېما'],
  ['Arabic', 'JavaScript هي لغة برمجة شائعة'],
  ['Hebrew', 'React היא ספרייה לבניית ממשקים'],
  ['Yiddish', 'Linux איז א גוטע סיסטעם'],
  ['Dhivehi (Thaana)', 'Python އަކީ ރަނގަޅު ބަހެކެވެ'],
  ['Syriac', 'Unicode ܠܫܢܐ ܣܘܪܝܝܐ'],
  ["N'Ko", 'Unicode ߒߞߏ ߛߓߍߛߎ߲'],
  ['Adlam (Fulani)', 'Unicode 𞤀𞤣𞤤𞤢𞤥 𞤆𞤵𞤤𞤢𞤪'],
];
for (const [lang, text] of languages) {
  test(`language: ${lang}`, () => assert.equal(detect(text), 'rtl'));
}
