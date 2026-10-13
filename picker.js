// RefreshGeek element picker. Injected only when you click "Pick element" in the popup.
(() => {
  if (globalThis.__refreshGeekPicker) return;
  globalThis.__refreshGeekPicker = true;

  const host = document.createElement('div');
  host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
  const root = host.attachShadow({ mode: 'closed' });
  const mk = (t, c) => { const e = document.createElement(t); if (c) e.className = c; root.appendChild(e); return e; };
  mk('style').textContent = `    .box{position:fixed;border:3px solid #16a34a;background:rgba(22,163,74,.12);border-radius:4px;transition:all .06s;pointer-events:none}
    .tag{position:fixed;max-width:60vw;background:#16a34a;color:#fff;font:600 12px/1.3 system-ui,sans-serif;padding:3px 8px;border-radius:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
    .bar{position:fixed;left:50%;top:14px;transform:translateX(-50%);background:#11111b;color:#fff;font:14px/1.4 system-ui,sans-serif;padding:10px 16px;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.35);pointer-events:none}
    .bar b{color:#4ade80}
`;
  const bar = mk('div', 'bar'), box = mk('div', 'box'), tag = mk('div', 'tag');
  const say = (t) => { bar.textContent = ''; const b = document.createElement('b'); b.textContent = 'RefreshGeek'; bar.append(b, ': ' + t); };
  say('click the part of the page to watch. Press Esc to cancel.');
  document.documentElement.appendChild(host);

  const esc = (s) => (window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/[^\w-]/g, '\\$&'));
  // Class names and ids that look machine-made (hashes, long numbers) change between page loads, so skip them.
  const stable = (s) => !!s && s.length < 40 && !/\d{3,}/.test(s) && !/^(css|sc|jsx|svelte|emotion|tw|ng-tns)-/.test(s) && !/__[A-Za-z0-9-]{4,}$/.test(s)
    && !((s.match(/\d/g) || []).length >= 2 && /[0-9][a-zA-Z]|[a-zA-Z][0-9]/.test(s)) && !/^(is-|has-)?(active|hover|focus|focused|selected|open|visible|hidden)$/.test(s);
  const unique = (sel, el) => { try { const l = document.querySelectorAll(sel); return l.length === 1 && l[0] === el; } catch { return false; } };

  function part(el) {
    const tagName = el.tagName.toLowerCase();
    for (const a of ['data-testid', 'data-test', 'data-qa', 'data-id', 'itemprop', 'name', 'aria-label']) {
      const v = el.getAttribute(a);
      if (v && v.length < 60 && stable(v.replace(/\s+/g, ''))) return `${tagName}[${a}="${v.replace(/"/g, '\\"')}"]`;
    }
    let p = tagName;
    const cls = [...el.classList].filter(stable).slice(0, 2);
    if (cls.length) p += cls.map((c) => '.' + esc(c)).join('');
    const parent = el.parentElement;
    if (parent) {
      const same = [...parent.children].filter((c) => c.tagName === el.tagName && (!cls.length || cls.every((k) => c.classList.contains(k))));
      if (same.length > 1) p += `:nth-of-type(${[...parent.children].filter((c) => c.tagName === el.tagName).indexOf(el) + 1})`;
    }
    return p;
  }
  function selectorFor(el) {
    if (el.id && stable(el.id) && unique('#' + esc(el.id), el)) return '#' + esc(el.id);
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && cur !== document.documentElement) {
      if (cur !== el && cur.id && stable(cur.id) && unique('#' + esc(cur.id), cur)) { parts.unshift('#' + esc(cur.id)); break; }
      parts.unshift(part(cur));
      const sel = parts.join(' > ');
      if (unique(sel, el)) return sel;
      if (cur === document.body) break;
      cur = cur.parentElement;
    }
    const sel = parts.join(' > ');
    return unique(sel, el) ? sel : (cur === document.body || !cur ? 'body > ' : '') + sel;
  }

  let target = null;
  function show(el) {
    target = el;
    const r = el.getBoundingClientRect();
    Object.assign(box.style, { left: r.left - 3 + 'px', top: r.top - 3 + 'px', width: r.width + 6 + 'px', height: r.height + 6 + 'px' });
    tag.textContent = selectorFor(el);
    tag.style.left = Math.max(4, r.left) + 'px';
    tag.style.top = (r.top > 28 ? r.top - 26 : r.bottom + 6) + 'px';
  }
  const onMove = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (el && el !== host && el !== target && el !== document.documentElement) show(el);
  };
  const block = (e) => { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); };
  const finish = () => {
    removeEventListener('mousemove', onMove, true);
    for (const t of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']) removeEventListener(t, block, true);
    removeEventListener('click', onClick, true); removeEventListener('keydown', onKey, true);
    globalThis.__refreshGeekPicker = false;
  };
  const onClick = (e) => {
    block(e);
    const el = target || document.elementFromPoint(e.clientX, e.clientY);
    if (!el) return;
    const selector = selectorFor(el);
    finish();
    box.style.borderColor = '#16a34a';
    say('watching this part of the page. Changes will pop up as a notification.');
    chrome.runtime.sendMessage({ type: 'picked', selector }).catch(() => {});
    setTimeout(() => host.remove(), 2600);
  };
  const onKey = (e) => { if (e.key === 'Escape') { block(e); finish(); host.remove(); } };
  addEventListener('mousemove', onMove, true);
  for (const t of ['mousedown', 'mouseup', 'pointerdown', 'pointerup']) addEventListener(t, block, true);
  addEventListener('click', onClick, true);
  addEventListener('keydown', onKey, true);
})();
