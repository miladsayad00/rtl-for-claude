/*
 * rtl-for-claude for claude.ai: content script.
 *
 * Relies on RtlFixerBidi (bidi.js, generated from core/bidi.ts).
 *
 * The page lays out each paragraph by its first strong letter, so a Persian
 * paragraph that opens with an English word turns left-to-right. This script
 * decides every block's direction from its word share instead and writes it to
 * the block's `dir` attribute:
 *
 *   - blocks (p, li, headings, cells, ...) get dir from their own text, code
 *     excluded; blocks without letters inherit from their container;
 *   - containers (lists, tables, quotes) get the dominant direction of their
 *     blocks, and their horizontal padding/borders are mirrored so bullets and
 *     quote bars sit on the right side;
 *   - code blocks always stay LTR, inline code is isolated inside RTL text;
 *   - the message composer follows what is being typed.
 *
 * Nothing is touched in areas without RTL text. Streaming replies are handled
 * through a throttled MutationObserver.
 */
(() => {
  'use strict';
  const B = globalThis.RtlFixerBidi;
  if (!B || globalThis.__rtlFixerLoaded) return;
  globalThis.__rtlFixerLoaded = true;

  const ATTR = 'data-rtlfix';
  const ORIG = 'data-rtlfix-orig';
  const BLOCK_SEL = 'p,li,h1,h2,h3,h4,h5,h6,dt,dd,td,th,figcaption,summary,caption';
  const CONTAINER_SEL = 'ul,ol,table,blockquote,dl';
  const SKIP_SEL = 'pre,code,kbd,samp,script,style,svg,textarea,input,select,math,.katex';
  const EDITOR_SEL = '[contenteditable="true"],[contenteditable=""],textarea';
  const SKIP_TEXT_TAGS = new Set(['PRE', 'CODE', 'KBD', 'SAMP', 'SCRIPT', 'STYLE', 'SVG', 'MATH']);

  const settings = { enabled: true, threshold: 0.3 };
  const opts = () => ({ threshold: settings.threshold });

  // ---- text extraction -----------------------------------------------------

  const isBlock = el => el.matches(BLOCK_SEL) || el.matches(CONTAINER_SEL) || isTextDiv(el);

  /** A div that holds text itself (e.g. a user message bubble). */
  function isTextDiv(el) {
    if (el.tagName !== 'DIV') return false;
    for (const n of el.childNodes) {
      if (n.nodeType === 3 && /\p{L}/u.test(n.nodeValue)) return true;
    }
    return false;
  }

  /** The block's own text: no code, no nested blocks. */
  function ownText(root) {
    let out = '';
    const walk = node => {
      for (const n of node.childNodes) {
        if (n.nodeType === 3) out += n.nodeValue;
        else if (n.nodeType === 1) {
          if (SKIP_TEXT_TAGS.has(n.tagName.toUpperCase())) {
            out += ' ';
            continue;
          }
          if (isBlock(n)) {
            out += '\n';
            continue;
          }
          walk(n);
        }
      }
    };
    walk(root);
    return out;
  }

  // ---- applying a direction --------------------------------------------------

  function setDir(el, dir) {
    if (el.getAttribute(ATTR) === dir) return;
    if (!el.hasAttribute(ATTR)) el.setAttribute(ORIG, el.getAttribute('dir') ?? '');
    // Mirror first: it must read the box as the page laid it out.
    if (el.matches(CONTAINER_SEL)) {
      mirror(el, false);
      if (dir === 'rtl' && getComputedStyle(el).direction !== 'rtl') mirror(el, true);
    }
    el.setAttribute(ATTR, dir);
    el.setAttribute('dir', dir);
  }

  function clearDir(el) {
    if (!el.hasAttribute(ATTR)) return;
    const orig = el.getAttribute(ORIG);
    if (orig) el.setAttribute('dir', orig);
    else el.removeAttribute('dir');
    el.removeAttribute(ATTR);
    el.removeAttribute(ORIG);
    if (el.matches(CONTAINER_SEL)) mirror(el, false);
  }

  /** Swaps left/right padding, margin and border of a container laid out RTL. */
  function mirror(el, on) {
    const keys = ['padding', 'margin', 'border'];
    if (!on) {
      if (el.dataset.rtlfixMirrored) {
        for (const k of keys) {
          el.style.removeProperty(`${k}-left`);
          el.style.removeProperty(`${k}-right`);
        }
        delete el.dataset.rtlfixMirrored;
      }
      return;
    }
    if (el.dataset.rtlfixMirrored || el.tagName === 'TABLE') return;
    const cs = getComputedStyle(el);
    const swap = {};
    for (const k of keys) {
      const prop = k === 'border' ? s => `border-${s}` : s => `${k}-${s}`;
      const l = k === 'border' ? cs.borderLeft : cs.getPropertyValue(prop('left'));
      const r = k === 'border' ? cs.borderRight : cs.getPropertyValue(prop('right'));
      if (l !== r) swap[k] = [l, r];
    }
    if (!Object.keys(swap).length) return;
    for (const [k, [l, r]] of Object.entries(swap)) {
      el.style.setProperty(`${k}-left`, r, 'important');
      el.style.setProperty(`${k}-right`, l, 'important');
    }
    el.dataset.rtlfixMirrored = '1';
  }

  // ---- deciding --------------------------------------------------------------

  function processBlock(el) {
    if (el.closest(SKIP_SEL) || el.closest(EDITOR_SEL)) return;
    const d = B.detect(ownText(el), opts());
    const inRtl = !!el.parentElement?.closest(`[${ATTR}="rtl"]`);
    if (d === 'rtl') setDir(el, 'rtl');
    else if (d === 'ltr' && (inRtl || el.hasAttribute(ATTR))) setDir(el, 'ltr');
    else clearDir(el);
  }

  function processContainer(el) {
    if (el.closest(SKIP_SEL) || el.closest(EDITOR_SEL)) return;
    const text = el.textContent;
    if (!B.hasRtl(text)) return clearDir(el);
    const parts = [];
    el.querySelectorAll(BLOCK_SEL).forEach(b => {
      if (!b.closest(SKIP_SEL)) parts.push(ownText(b));
    });
    if (!parts.length) parts.push(text);
    const d = B.dominant(parts, opts());
    if (d === 'rtl') setDir(el, 'rtl');
    else if (d === 'ltr') setDir(el, 'ltr');
    else clearDir(el);
  }

  function processEditor(el) {
    const text = el.tagName === 'TEXTAREA' ? el.value : el.innerText;
    const d = B.detect(text || '', opts());
    // ProseMirror owns its root's attributes, so direction goes on the wrapper.
    const host = el.tagName === 'TEXTAREA' ? el : el.parentElement;
    if (!host) return;
    if (d === 'rtl') setDir(host, 'rtl');
    else if (d === 'ltr' && host.hasAttribute(ATTR)) setDir(host, 'ltr');
    else if (d === 'neutral') clearDir(host);
  }

  function processTree(root) {
    if (!settings.enabled || !root) return;
    const scope = root.nodeType === 1 ? root : root.parentElement;
    if (!scope) return;
    // Containers first, so blocks can see an RTL ancestor.
    const containers = [...scope.querySelectorAll(CONTAINER_SEL)];
    if (scope.matches?.(CONTAINER_SEL)) containers.unshift(scope);
    containers.forEach(processContainer);
    const blocks = [...scope.querySelectorAll(`${BLOCK_SEL},div`)].filter(
      el => el.tagName !== 'DIV' || isTextDiv(el),
    );
    if (scope.matches?.(BLOCK_SEL) || isTextDiv(scope)) blocks.unshift(scope);
    blocks.forEach(processBlock);
  }

  // ---- watching the page -----------------------------------------------------

  const pending = new Set();
  let scheduled = false;
  let lastRun = 0;
  const MIN_INTERVAL = 120; // ms; keeps streaming replies cheap

  function schedule(node) {
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return;
    // Re-check the nearest container (or block) that holds the change.
    const target = el.closest(CONTAINER_SEL) || el.closest(BLOCK_SEL) || el;
    pending.add(target);
    if (scheduled) return;
    scheduled = true;
    const wait = Math.max(0, MIN_INTERVAL - (performance.now() - lastRun));
    setTimeout(() => requestAnimationFrame(flush), wait);
  }

  function flush() {
    scheduled = false;
    lastRun = performance.now();
    const items = [...pending];
    pending.clear();
    for (const el of items) {
      if (!el.isConnected) continue;
      // Skip elements already covered by an ancestor in this batch.
      if (items.some(o => o !== el && o.isConnected && o.contains(el))) continue;
      processTree(el);
      const outer = el.parentElement?.closest(CONTAINER_SEL);
      if (outer) processContainer(outer);
    }
  }

  const observer = new MutationObserver(muts => {
    if (!settings.enabled) return;
    for (const m of muts) {
      if (m.type === 'characterData') schedule(m.target);
      else m.addedNodes.forEach(n => schedule(n.nodeType === 1 ? n : m.target));
      if (m.type === 'childList' && m.removedNodes.length) schedule(m.target);
    }
  });

  document.addEventListener(
    'input',
    e => {
      const el = e.target;
      if (settings.enabled && el instanceof Element && el.matches(EDITOR_SEL)) processEditor(el);
    },
    true,
  );

  function start() {
    processTree(document.body);
    document.querySelectorAll(EDITOR_SEL).forEach(processEditor);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function stop() {
    observer.disconnect();
    document.querySelectorAll(`[${ATTR}]`).forEach(clearDir);
  }

  function apply(next) {
    const was = settings.enabled;
    Object.assign(settings, next);
    document.documentElement.toggleAttribute('data-rtlfix-on', settings.enabled);
    if (was && settings.enabled) {
      // threshold changed: re-evaluate everything
      document.querySelectorAll(`[${ATTR}]`).forEach(clearDir);
      processTree(document.body);
    } else if (settings.enabled) start();
    else stop();
  }

  // Settings live in extension storage when available (not in a userscript).
  const storage = globalThis.chrome?.storage?.sync;
  settings.enabled = false; // `apply` below turns it on
  if (storage) {
    storage.get({ enabled: true, threshold: 0.3 }, v => apply(v));
    globalThis.chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return;
      const next = {};
      for (const [k, { newValue }] of Object.entries(changes)) next[k] = newValue;
      apply(next);
    });
  } else {
    apply({ enabled: true });
  }
})();
