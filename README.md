<div align="center">

<img src="claude-code-plugin/.claude-plugin/icon.png" width="96" alt="RTL for Claude icon">

# RTL for Claude

**Correct right-to-left layout for Claude, in every RTL language.**

Persian (Farsi) · Arabic · Hebrew · Urdu · Kurdish · Pashto · Sindhi · Uyghur · Yiddish · Dhivehi · Syriac · and more

[![Open source](https://img.shields.io/badge/open%20source-MIT-green.svg)](LICENSE)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-c96442.svg)](#claude-code)
[![Browser extension](https://img.shields.io/badge/claude.ai-extension-4285F4.svg)](#claudeai-in-the-browser)

[English](#the-problem) · [فارسی](#فارسی) · [العربية](#العربية) · [עברית](#עברית) · [اردو](#اردو)

</div>

---

## The problem

Browsers and chat renderers choose each paragraph's direction from its **first strong letter** (the Unicode `dir="auto"` rule). So when a right-to-left paragraph starts with an English word, the whole paragraph flips to left-to-right:

<table>
<tr><th>With the first-letter rule (wrong)</th><th>With RTL for Claude (right)</th></tr>
<tr><td dir="ltr" align="left">React یک کتابخانه برای ساخت رابط کاربری است.</td><td dir="rtl" align="right">React یک کتابخانه برای ساخت رابط کاربری است.</td></tr>
</table>

In technical conversations with Claude this happens all the time: product names, commands and code terms open sentences constantly.

## The fix

RTL for Claude decides each paragraph's direction from the **share of words in each script**, not from its first letter:

1. **Strip what has no language**: code, URLs, e-mails, file paths, emoji, numbers.
2. **Count words by Unicode script** (Arabic, Hebrew, Syriac, Thaana, N'Ko, Adlam, Hanifi Rohingya, … are RTL). The zero-width non-joiner (Persian half-space) stays inside the word.
3. **RTL wins at 30% of words.** In technical RTL writing the grammar is RTL while many nouns are English, so a lower bar is right. A single RTL word inside an English sentence does not flip it.
4. **Letter-less paragraphs inherit.** A line of just numbers or code takes the direction of the message, list or table around it.

<table>
<tr><th>Text</th><th><code>dir="auto"</code></th><th>RTL for Claude</th></tr>
<tr><td dir="rtl" align="right">React یک کتابخانه است</td><td>LTR ❌</td><td>RTL ✅</td></tr>
<tr><td dir="rtl" align="right">Run <code>npm install</code> و بعد Docker رو up کن</td><td>LTR ❌</td><td>RTL ✅</td></tr>
<tr><td dir="rtl" align="right">JavaScript هي لغة برمجة شائعة</td><td>LTR ❌</td><td>RTL ✅</td></tr>
<tr><td dir="rtl" align="right">React היא ספרייה לבניית ממשקים</td><td>LTR ❌</td><td>RTL ✅</td></tr>
<tr><td dir="ltr" align="left">The word سلام means hello</td><td>LTR ✅</td><td>LTR ✅</td></tr>
<tr><td>A code block inside an RTL reply</td><td>–</td><td>always LTR ✅</td></tr>
</table>

## Supported languages

Every language written in a right-to-left script, including:

| Script | Languages |
|---|---|
| Arabic | Arabic, Persian (Farsi, Dari), Urdu, Pashto, Kurdish (Sorani), Sindhi, Uyghur, Balochi, Kashmiri, Punjabi (Shahmukhi), South Azerbaijani, Malay (Jawi), Hausa (Ajami) |
| Hebrew | Hebrew, Yiddish, Ladino |
| Thaana | Dhivehi (Maldivian) |
| Syriac | Syriac, Aramaic (Assyrian, Chaldean) |
| N'Ko | Manding languages (Bambara, Maninka, Dyula) |
| Adlam | Fulani (Pulaar, Fulfulde) |
| Others | Hanifi Rohingya, Mandaic, Samaritan, Mende Kikakui, Yezidi |

## Install

There are two parts. Install the one for where you chat with Claude.

| Where you use Claude | What to install |
|---|---|
| **Claude Code**: terminal, the **Code** tab of the desktop app, VS Code, JetBrains | [Claude Code plugin](#claude-code) |
| **claude.ai** in Chrome, Edge, Brave, Opera, Firefox | [Browser extension](#claudeai-in-the-browser) or [userscript](#userscript) |

> **The desktop app's Chat tab** does not load extensions or scripts, so no plugin can change it. To chat in an RTL language, use claude.ai in your browser with the extension, or the desktop app's Code tab with the plugin.

### Claude Code

In a Claude Code terminal session:

```
/plugin install rtl-fixer --marketplace miladsayad00/rtl-for-claude
```

Answer `y` to add the marketplace, then pick a scope (user scope = every project).

From a shell:

```
claude plugin install rtl-fixer --marketplace miladsayad00/rtl-for-claude
```

In the **desktop app** (where `/plugin` does not run): click **+** next to the prompt box → **Plugins** → **Add marketplace** → enter `miladsayad00/rtl-for-claude` → **Add plugin** on *rtl-fixer*.

**How it works:** before each message is drawn, the plugin inserts an invisible RIGHT-TO-LEFT MARK (U+200F) at the start of every RTL paragraph, list item, heading, quote and table cell, placed after the markdown prefix so lists and headings keep working. Only the drawing changes. The saved conversation, `/copy` and what Claude sees stay exactly as written. The plugin needs no settings, no network, no files and no tools.

### claude.ai in the browser

**Install by hand (works today):**

1. Download `rtl-for-claude-extension-<version>.zip` from the [latest release](../../releases/latest) and unzip it.
2. Open `chrome://extensions` (Edge: `edge://extensions`, Brave: `brave://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and choose the unzipped folder.
5. Reload claude.ai.

**Firefox:** open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → choose `manifest.json` from the unzipped folder. A temporary add-on is removed when Firefox restarts, so for permanent use install the [userscript](#userscript) instead.

Chrome Web Store and Firefox Add-ons listings are coming.

**What it does:**

- sets the direction of every paragraph, list item, heading and table cell on its own;
- mirrors lists and quotes, so bullets and quote bars sit on the right;
- keeps code blocks left-to-right, and isolates inline code inside RTL text;
- fixes replies while they stream in;
- makes the message box right-to-left while you type in an RTL language;
- includes a popup to switch it off or change sensitivity.

### Userscript

For Tampermonkey, Violentmonkey or Greasemonkey (any browser, including Firefox and Safari): install the extension manager, then open `rtl-for-claude.user.js` from the [latest release](../../releases/latest).

## Privacy

Nothing is collected or sent anywhere. The extension runs only on `claude.ai`, and its single permission is `storage`, used to save its two settings. The Claude Code plugin has no network, file or tool access.

## Open source

RTL for Claude is free and open source under the [MIT License](LICENSE). Issues, ideas and pull requests are welcome, especially example sentences in languages that are not detected well.

### Development

Requires Node.js 22.13 or newer; there are no dependencies.

```
npm test        # detection tests, every RTL language
npm run build   # generate the plugin and extension copies, icons, dist/
```

| Folder | Contents |
|---|---|
| `core/` | detection algorithm (`bidi.ts`), the single source of truth, and its tests |
| `claude-code-plugin/` | Claude Code plugin: `hooks/register.ts` + tests (`claude plugin test claude-code-plugin`) |
| `browser-extension/` | Manifest V3 extension for claude.ai (Chrome, Edge, Firefox); `test/demo.html` is a mock chat to try it on |
| `scripts/build.mjs` | build: generated copies of the core, icons, userscript, store zip |

`claude-code-plugin/hooks/bidi.js` and `browser-extension/bidi.js` are generated: edit `core/bidi.ts` and run `npm run build`.

---

<div dir="rtl">

## ‏فارسی

‏**RTL for Claude** متن‌های فارسی را در Claude درست راست‌چین می‌کند، حتی وقتی پاراگراف با یک کلمهٔ انگلیسی شروع شود. جهت هر پاراگراف از نسبت کلمه‌های فارسی و انگلیسی تعیین می‌شود، نه از حرف اول. کد، لینک و مسیر فایل در این شمارش حساب نمی‌شوند و بلوک‌های کد همیشه چپ‌چین می‌مانند.

### ‏نصب روی Claude Code (ترمینال، تب Code اپ دسکتاپ، VS Code)

‏در ترمینال Claude Code این دستور را اجرا کنید:

</div>

```
/plugin install rtl-fixer --marketplace miladsayad00/rtl-for-claude
```

<div dir="rtl">

‏در اپ دسکتاپ:

1. ‏در تب **Code**، روی دکمهٔ **+** کنار باکس پیام بزنید و **Plugins** را انتخاب کنید.
2. ‏گزینهٔ **Add marketplace** را بزنید و این آدرس را وارد کنید:

</div>

```
miladsayad00/rtl-for-claude
```

<div dir="rtl">

3. ‏کنار پلاگین **rtl-fixer** روی **Add plugin** بزنید.

### ‏نصب روی claude.ai در مرورگر

1. ‏فایل zip افزونه را از صفحهٔ [Releases](../../releases/latest) دانلود و از حالت فشرده خارج کنید.
2. ‏صفحهٔ افزونه‌های مرورگر را باز کنید (در کروم: منوی Extensions، گزینهٔ Manage extensions).
3. ‏گزینهٔ **Developer mode** را روشن کنید.
4. ‏روی **Load unpacked** بزنید و پوشهٔ افزونه را انتخاب کنید.

‏نسخهٔ userscript هم برای Tampermonkey و Violentmonkey در همان صفحهٔ Releases هست.

> ‏تب **Chat** اپ دسکتاپ اجازهٔ نصب افزونه نمی‌دهد. برای چت فارسی از claude.ai در مرورگر استفاده کنید.

‏این پروژه **متن‌باز و رایگان** است (لایسنس MIT). هیچ داده‌ای جمع‌آوری یا ارسال نمی‌شود.

</div>

<div dir="rtl">

## ‏العربية

‏يعرض **RTL for Claude** النصوص العربية في Claude من اليمين إلى اليسار بشكل صحيح، حتى عندما تبدأ الفقرة بكلمة إنجليزية. يُحدَّد اتجاه كل فقرة بنسبة الكلمات في كل لغة، لا بالحرف الأول، وتبقى كتل الشيفرة دائمًا من اليسار إلى اليمين.

‏**في Claude Code** نفّذ الأمر التالي:

</div>

```
/plugin install rtl-fixer --marketplace miladsayad00/rtl-for-claude
```

<div dir="rtl">

‏**في claude.ai**: حمّل الإضافة من صفحة [الإصدارات](../../releases/latest)، ثم فعّل **Developer mode** في صفحة الإضافات وثبّتها عبر **Load unpacked**، أو استخدم السكربت مع Tampermonkey.

‏المشروع **مفتوح المصدر ومجاني** (رخصة MIT) ولا يجمع أي بيانات.

</div>

<div dir="rtl">

## ‏עברית

‏**RTL for Claude** מציג טקסט עברי ב-Claude מימין לשמאל כראוי, גם כשהפסקה מתחילה במילה באנגלית. כיוון כל פסקה נקבע לפי יחס המילים בכל שפה ולא לפי האות הראשונה, ובלוקי קוד נשארים תמיד משמאל לימין.

‏**ב-Claude Code** הריצו את הפקודה:

</div>

```
/plugin install rtl-fixer --marketplace miladsayad00/rtl-for-claude
```

<div dir="rtl">

‏**ב-claude.ai**: הורידו את התוסף מדף [הגרסאות](../../releases/latest), הפעילו **Developer mode** בדף התוספים והתקינו דרך **Load unpacked**, או השתמשו בסקריפט עם Tampermonkey.

‏הפרויקט **בקוד פתוח וחינמי** (רישיון MIT) ואינו אוסף מידע.

</div>

<div dir="rtl">

## ‏اردو

‏**RTL for Claude** اردو متن کو Claude میں درست طور پر دائیں سے بائیں دکھاتا ہے، چاہے پیراگراف انگریزی لفظ سے شروع ہو۔ ہر پیراگراف کی سمت الفاظ کے تناسب سے طے ہوتی ہے، پہلے حرف سے نہیں، اور کوڈ بلاک ہمیشہ بائیں سے دائیں رہتے ہیں۔

‏**Claude Code میں** یہ کمانڈ چلائیں:

</div>

```
/plugin install rtl-fixer --marketplace miladsayad00/rtl-for-claude
```

<div dir="rtl">

‏**claude.ai میں**: [ریلیزز](../../releases/latest) کے صفحے سے ایکسٹینشن ڈاؤن لوڈ کریں، ایکسٹینشنز کے صفحے میں **Developer mode** آن کریں اور **Load unpacked** سے انسٹال کریں، یا Tampermonkey کے ساتھ یوزر اسکرپٹ استعمال کریں۔

‏یہ منصوبہ **اوپن سورس اور مفت** ہے (MIT لائسنس) اور کوئی ڈیٹا جمع نہیں کرتا۔

</div>
