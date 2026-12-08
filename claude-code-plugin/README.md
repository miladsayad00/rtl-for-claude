# RTL Fixer for Claude Code

Correct right-to-left layout for Persian (Farsi), Arabic, Hebrew, Urdu, Kurdish, Pashto and every other RTL language in Claude Code: terminal, desktop app (Code tab), VS Code and mobile.

Renderers lay out each paragraph by its *first strong letter*, so a Persian paragraph that starts with an English word (`React یک کتابخانه است`) is shown left-to-right. This plugin decides each paragraph's direction from the **share of words in each script** instead, ignoring code, URLs, file paths and emoji, and inserts an invisible RIGHT-TO-LEFT MARK (U+200F) at the start of RTL paragraphs, list items, headings, quotes and table cells. Code blocks are never touched.

Only the drawing changes: the stored conversation, `/copy` and what the model sees stay exactly as written. No settings and no network access.

## Install

```
/plugin install rtl-fixer --marketplace miladsayad00/rtl-for-claude
```

In the desktop app: click **+** next to the prompt box → **Plugins** → **Add marketplace** `miladsayad00/rtl-for-claude` → **Add plugin**.

See the repository README for details and the browser extension for claude.ai.
Open source under the MIT License.
