#!/usr/bin/env node
// Builds every target from core/bidi.ts (Node >= 22.13, no dependencies).
//
//   node scripts/build.mjs              generate files + icons + dist/
//   node scripts/build.mjs --dev <dir>  also copy the Claude Code plugin to <dir>
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { execFileSync } from 'node:child_process';
import { deflateSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

process.removeAllListeners('warning'); // stripTypeScriptTypes is "experimental"
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const p = (...s) => join(root, ...s);
const banner = '// GENERATED from core/bidi.ts by scripts/build.mjs - do not edit.\n';

// 1. core -> plain JS (ES module)
const ts = readFileSync(p('core/bidi.ts'), 'utf8');
const esm = stripTypeScriptTypes(ts, { mode: 'strip' })
  // collapse the blank runs type stripping leaves behind
  .replace(/^[ \t]+$/gm, '')
  .replace(/\n{3,}/g, '\n\n');

// 2. Claude Code plugin: ES module beside the hooks module
writeFileSync(p('claude-code-plugin/hooks/bidi.js'), banner + esm);
writeFileSync(
  p('claude-code-plugin/hooks/bidi.d.ts'),
  banner +
    [...ts.matchAll(/^export (type|interface) [\s\S]*?^}|^export type .*;$/gm)].map(m => m[0]).join('\n\n') +
    '\n' +
    [...ts.matchAll(/^export function (\w+)(\([^)]*\)): ([^{]+)\{/gm)]
      .map(m => `export declare function ${m[1]}${m[2].replace(/: (\w+) = [^,)]+/g, '?: $1')}: ${m[3].trim()};`)
      .join('\n') +
    '\nexport declare const RLM: string;\nexport declare const LRM: string;\n',
);
writeFileSync(p('claude-code-plugin/.claude-plugin/icon.png'), icon(512));

// 3. Browser extension: classic script exposing a global
const names = [...esm.matchAll(/^export (?:function|const) (\w+)/gm)].map(m => m[1]);
const classic =
  banner +
  '(() => {\n' +
  esm.replace(/^export /gm, '') +
  `\nglobalThis.RtlFixerBidi = { ${names.join(', ')} };\n})();\n`;
writeFileSync(p('browser-extension/bidi.js'), classic);

// 4. Icons: a right-aligned paragraph glyph on a rounded tile
const manifest = JSON.parse(readFileSync(p('browser-extension/manifest.json'), 'utf8'));
mkdirSync(p('browser-extension/icons'), { recursive: true });
for (const size of [16, 32, 48, 128]) writeFileSync(p(`browser-extension/icons/${size}.png`), icon(size));

// 5. Userscript (Tampermonkey / Violentmonkey)
mkdirSync(p('dist'), { recursive: true });
const css = readFileSync(p('browser-extension/styles.css'), 'utf8');
const content = readFileSync(p('browser-extension/content.js'), 'utf8');
writeFileSync(
  p('dist/rtl-for-claude.user.js'),
  `// ==UserScript==
// @name         RTL for Claude
// @namespace    rtl-for-claude
// @version      ${manifest.version}
// @description  ${manifest.description}
// @match        https://claude.ai/*
// @grant        GM_addStyle
// @run-at       document-idle
// @license      MIT
// ==/UserScript==
GM_addStyle(${JSON.stringify(css)});
${classic}
${content}`,
);

// 6. Store packages
const zip = (srcDir, out) => {
  rmSync(out, { force: true });
  // bsdtar writes zip archives; on Windows use the system one, not Git's GNU tar.
  const tar = process.platform === 'win32' ? join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'bsdtar';
  execFileSync(tar, ['-a', '-c', '-f', out, '-C', srcDir, '.'], { stdio: 'inherit' });
};
const ext = p('dist/extension');
rmSync(ext, { recursive: true, force: true });
cpSync(p('browser-extension'), ext, {
  recursive: true,
  filter: s => !s.startsWith(p('browser-extension', 'test')),
});
try {
  zip(ext, p(`dist/rtl-for-claude-extension-${manifest.version}.zip`));
} catch {
  console.warn('! zip skipped (needs bsdtar, as shipped with Windows 10+ and macOS)');
}

// 7. Optional: copy the plugin to a Claude Code dev-mods folder for hot reload
const devIdx = process.argv.indexOf('--dev');
if (devIdx > 0) {
  const dest = resolve(process.argv[devIdx + 1], 'rtl-fixer');
  for (const d of ['.claude-plugin', 'hooks', 'tests']) {
    if (existsSync(join(dest, d)) && d !== '.claude-plugin') rmSync(join(dest, d), { recursive: true });
    cpSync(p('claude-code-plugin', d), join(dest, d), {
      recursive: true,
      filter: s => !s.includes(`${join('.claude-plugin', 'types')}`),
    });
  }
  console.log('copied plugin to', dest);
}
console.log('built:', names.join(', '));

// ---------------------------------------------------------------------------
function icon(n) {
  const px = new Uint8Array(n * n * 4);
  const r = n * 0.22; // corner radius
  const bg = [201, 100, 66]; // Claude-like clay
  const fg = [255, 255, 255];
  const inRound = (x, y) => {
    const cx = Math.min(Math.max(x, r), n - r), cy = Math.min(Math.max(y, r), n - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  };
  // four lines, flush right, of decreasing length
  const lines = [1, 0.62, 0.85, 0.5];
  const left = n * 0.2, right = n * 0.8, top = n * 0.24, step = n * 0.16, th = Math.max(1, n * 0.085);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      // 4x supersampling for smooth edges
      let cov = 0, fgc = 0;
      for (let sy = 0; sy < 2; sy++)
        for (let sx = 0; sx < 2; sx++) {
          const X = x + (sx + 0.5) / 2, Y = y + (sy + 0.5) / 2;
          if (!inRound(X, Y)) continue;
          cov++;
          lines.forEach((len, k) => {
            const y0 = top + k * step;
            const x0 = right - (right - left) * len;
            if (Y >= y0 && Y < y0 + th && X >= x0 && X <= right) fgc++;
          });
        }
      const a = cov / 4, f = cov ? fgc / cov : 0;
      for (let c = 0; c < 3; c++) px[i + c] = Math.round(bg[c] * (1 - f) + fg[c] * f);
      px[i + 3] = Math.round(a * 255);
    }
  return png(n, n, px);
}

function png(w, h, rgba) {
  const crcTable = Array.from({ length: 256 }, (_, k) => {
    let c = k;
    for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = buf => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
