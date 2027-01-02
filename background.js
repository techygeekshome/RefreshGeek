// RefreshGeek background (service worker in Chromium, event page in Firefox).
//
// How the timer survives the background being unloaded:
//  1. Every running tab is stored in storage.session (key "tab:<id>") with the time of its next refresh.
//  2. A chrome.alarms alarm ("r:<id>") is set for that time. Chrome only lets packed extensions fire alarms
//     30 seconds or more apart, so for shorter timers the alarm is only a safety net.
//  3. While any timer runs, a one second ticker updates the toolbar countdown and refreshes tabs that are due.
//     Each badge update is an extension API call, which keeps Chrome's service worker awake.
//  4. On sites you have given access to (watching, keep scroll, remembered sites), a tiny timer in the page
//     sends a "due" message when the refresh is due. A message wakes the background straight away.
//  5. When the background starts again it reads storage.session and refreshes any tab that is overdue.

const ACCENT = '#16a34a', ALERT = '#dc2626';
const DEF = { interval: 30, jitter: 0, hard: false, stopAfter: 0, stopAt: '', keepScroll: false,
  watch: false, target: 'page', selector: '', alertOn: 'change', keyword: '', stopOnChange: false, stopOnUse: false };
const SETTING_KEYS = Object.keys(DEF);
const WATCH_KEYS = ['watch', 'target', 'selector', 'alertOn', 'keyword'];
const TEXT_CAP = 20000;

const key = (id) => 'tab:' + id;
const timers = new Map();
const running = new Set();
let ticker = null;
// Every change to a tab's state goes through this queue, one at a time per tab, so a page load finishing
// part way through a refresh can't write back an old copy of the state.
const queues = new Map();
function locked(tabId, fn) {
  const p = (queues.get(tabId) || Promise.resolve()).then(fn, fn);
  queues.set(tabId, p.catch(() => {}));
  return p;
}

async function getState(tabId) { return (await chrome.storage.session.get(key(tabId)))[key(tabId)] || null; }
async function setState(tabId, st) { await chrome.storage.session.set({ [key(tabId)]: st }); }
function pick(o) { const r = {}; for (const k of SETTING_KEYS) r[k] = o[k] === undefined ? DEF[k] : o[k]; return r; }
function clean(s) {
  const r = pick(s || {});
  r.interval = Math.min(86400 * 7, Math.max(1, Math.round(Number(r.interval) || 30)));
  r.jitter = Math.min(r.interval * 10, Math.max(0, Math.round(Number(r.jitter) || 0)));
  r.stopAfter = Math.max(0, Math.round(Number(r.stopAfter) || 0));
  r.stopAt = /^\d\d:\d\d$/.test(r.stopAt || '') ? r.stopAt : '';
  r.target = r.target === 'element' ? 'element' : 'page';
  r.alertOn = ['change', 'appears', 'disappears'].includes(r.alertOn) ? r.alertOn : 'change';
  r.selector = String(r.selector || '').slice(0, 2000);
  r.keyword = String(r.keyword || '').slice(0, 200);
  for (const k of ['hard', 'keepScroll', 'watch', 'stopOnChange', 'stopOnUse']) r[k] = !!r[k];
  return r;
}
function delayMs(st) {
  const base = st.interval * 1000, j = st.jitter * 1000;
  return Math.max(1000, Math.round(base + (j ? (Math.random() * 2 - 1) * j : 0)));
}
function stopAtTs(hhmm, from) {
  if (!hhmm) return 0;
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(from); d.setHours(h, m, 0, 0);
  if (d.getTime() <= from) d.setDate(d.getDate() + 1);
  return d.getTime();
}
function hostOf(url) { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname : ''; } catch { return ''; } }
function fnv(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); }

// ---------- scheduling ----------
function schedule(tabId, nextAt) {
  clearTimeout(timers.get(tabId));
  timers.set(tabId, setTimeout(() => locked(tabId, () => fire(tabId)), Math.max(0, nextAt - Date.now())));
  chrome.alarms.create('r:' + tabId, { when: Math.max(nextAt, Date.now() + 1000) });
  running.add(tabId); startTicker();
}
function unschedule(tabId) {
  clearTimeout(timers.get(tabId)); timers.delete(tabId);
  chrome.alarms.clear('r:' + tabId); running.delete(tabId);
}
function startTicker() {
  if (ticker) return;
  ticker = setInterval(tick, 1000); tick();
}
function fmt(sec) {
  if (sec < 60) return String(sec);
  if (sec < 3600) return Math.floor(sec / 60) + 'm';
  return Math.floor(sec / 3600) + 'h';
}
async function tick() {
  if (!running.size) { clearInterval(ticker); ticker = null; return; }
  const all = await chrome.storage.session.get(null);
  const now = Date.now();
  for (const tabId of [...running]) {
    const st = all[key(tabId)];
    if (!st || !st.running) { running.delete(tabId); continue; }
    const left = Math.max(0, Math.ceil((st.nextAt - now) / 1000));
    chrome.action.setBadgeText({ tabId, text: fmt(left) }).catch(() => forget(tabId));
    chrome.action.setBadgeBackgroundColor({ tabId, color: st.changes ? ALERT : ACCENT }).catch(() => {});
    if (st.nextAt <= now - 500) locked(tabId, () => fire(tabId));
  }
}

async function start(tabId, settings, host) {
  const s = clean(settings), now = Date.now();
  const prev = await getState(tabId);
  const st = { ...s, running: true, count: 0, startedAt: now, stopAtTs: stopAtTs(s.stopAt, now), nextAt: now + delayMs(s),
    last: null, lastText: '', changes: 0, changedAt: 0, checks: 0, note: '', pendingCheck: false,
    host: host || (prev && prev.host) || '' };
  await setState(tabId, st);
  await chrome.storage.local.set({ defaults: s });
  schedule(tabId, st.nextAt);
  await armPage(tabId, st.nextAt, st.stopOnUse);
  if (st.watch) check(tabId);
  return getState(tabId);
}
async function stop(tabId, note) {
  const st = await getState(tabId);
  unschedule(tabId);
  chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
  if (!st) return null;
  st.running = false; st.nextAt = 0; st.note = note || ''; st.stoppedAt = Date.now();
  await setState(tabId, st);
  return st;
}
async function update(tabId, settings, host) {
  const s = clean(settings);
  let st = await getState(tabId);
  if (!st) st = { ...s, running: false, count: 0, changes: 0, checks: 0, last: null, lastText: '', note: '' };
  const watchChanged = WATCH_KEYS.some((k) => st[k] !== s[k]);
  const timeChanged = st.interval !== s.interval || st.jitter !== s.jitter;
  const useChanged = !!st.stopOnUse !== s.stopOnUse;
  Object.assign(st, s);
  if (host) st.host = host;
  if (watchChanged) { st.last = null; st.lastText = ''; st.note = ''; }
  if (st.running) {
    st.stopAtTs = stopAtTs(s.stopAt, Date.now());
    if (timeChanged) { st.nextAt = Date.now() + delayMs(st); }
  }
  await setState(tabId, st);
  if (st.running) {
    await chrome.storage.local.set({ defaults: s });
    if (timeChanged || useChanged) { schedule(tabId, st.nextAt); await armPage(tabId, st.nextAt, st.stopOnUse); }
    if (watchChanged && st.watch) check(tabId);
  }
  await saveRuleIfAny(host || st.host, s);
  return getState(tabId);
}
async function forget(tabId) {
  unschedule(tabId);
  await chrome.storage.session.remove(key(tabId));
}

async function fire(tabId) {
  {
    const st = await getState(tabId);
    if (!st || !st.running) { unschedule(tabId); return; }
    const now = Date.now();
    if (st.nextAt - now > 400) { schedule(tabId, st.nextAt); return; }
    if (st.stopAtTs && now >= st.stopAtTs) { await stop(tabId, 'time'); return; }
    if (st.keepScroll) st.scroll = await run(tabId, () => ({ x: scrollX, y: scrollY })) || st.scroll || null;
    try { await chrome.tabs.reload(tabId, { bypassCache: !!st.hard }); }
    catch { await forget(tabId); return; }
    st.count = (st.count || 0) + 1; st.lastAt = now; st.pendingCheck = true;
    if (st.stopAfter && st.count >= st.stopAfter) {
      st.running = false; st.nextAt = 0; st.note = 'count'; st.stoppedAt = now;
      unschedule(tabId); chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
    } else {
      st.nextAt = now + delayMs(st);
    }
    await setState(tabId, st);
    if (st.running) schedule(tabId, st.nextAt);
  }
}

// ---------- page helpers (only work on sites the user has given access to) ----------
async function run(tabId, func, args = []) {
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId }, func, args });
    return r ? r.result : undefined;
  } catch { return undefined; }
}
async function armPage(tabId, nextAt, onUse) {
  await run(tabId, (at, onUse) => {
    const g = globalThis;
    clearTimeout(g.__refreshGeekDue);
    g.__refreshGeekDue = setTimeout(() => { chrome.runtime.sendMessage({ type: 'due' }).catch(() => {}); }, Math.max(0, at - Date.now()) + 300);
    // "Stop when I use the page": real clicks, key presses, wheel scrolls and touches (not ones made by scripts).
    if (g.__refreshGeekUse) { for (const t of ['mousedown', 'keydown', 'wheel', 'touchstart']) removeEventListener(t, g.__refreshGeekUse, true); g.__refreshGeekUse = null; }
    if (onUse) {
      g.__refreshGeekUse = (e) => { if (!e.isTrusted) return; for (const t of ['mousedown', 'keydown', 'wheel', 'touchstart']) removeEventListener(t, g.__refreshGeekUse, true); g.__refreshGeekUse = null; chrome.runtime.sendMessage({ type: 'used' }).catch(() => {}); };
      for (const t of ['mousedown', 'keydown', 'wheel', 'touchstart']) addEventListener(t, g.__refreshGeekUse, { capture: true, passive: true });
    }
  }, [nextAt, !!onUse]);
}
function grabText(sel) {
  // Runs in the page: one quick read of the whole page or the picked part.
  const norm = (s) => String(s || '').replace(/[ \t\r\f\v\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  const el = sel ? document.querySelector(sel) : document.body;
  return el ? { ok: true, text: norm(el.innerText || el.textContent).slice(0, 100000) } : { ok: false };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Waits for the element, then for the text to settle (pages that fill in after load). The waiting happens
// here, not in the page, because browsers slow down timers in background tabs.
async function readText(tabId, sel) {
  await sleep(300);
  let prev = null, tries = 0;
  for (;;) {
    const r = await run(tabId, grabText, [sel]);
    if (!r) return r;
    if (!r.ok) { if (++tries > 16) return r; await sleep(500); continue; }
    if (r.text === prev || tries > 6) return r;
    prev = r.text; tries++; await sleep(500);
  }
}
function around(oldT, newT) {
  let i = 0; const n = Math.min(oldT.length, newT.length);
  while (i < n && oldT[i] === newT[i]) i++;
  const s = Math.max(0, i - 40);
  return (s ? '...' : '') + newT.slice(s, s + 160).replace(/\n+/g, ' ') + (s + 160 < newT.length ? '...' : '');
}
// Reads the page outside the queue (it can take a few seconds), then compares inside it.
// Never awaited from inside locked(), or it would wait on itself.
async function check(tabId) {
  const pre = await getState(tabId);
  if (!pre || !pre.watch) return;
  const res = await readText(tabId, pre.target === 'element' ? pre.selector : '');
  return locked(tabId, () => compare(tabId, res, pre));
}
async function compare(tabId, res, pre) {
  const st = await getState(tabId);
  if (!st || !st.watch || st.selector !== pre.selector || st.target !== pre.target) return;
  const now = Date.now();
  st.lastCheck = now;
  if (!res) { st.watchNote = 'noaccess'; await setState(tabId, st); return; }
  if (!res.ok) { st.watchNote = 'missing'; await setState(tabId, st); return; }
  const text = res.text, hash = fnv(text), kw = st.keyword.trim().toLowerCase();
  const has = kw ? text.toLowerCase().includes(kw) : null;
  const prev = st.last, prevText = st.lastText || '';
  st.last = { hash, has, len: text.length }; st.lastText = text.slice(0, TEXT_CAP); st.checks = (st.checks || 0) + 1; st.watchNote = '';
  let hit = false, why = '', body = '';
  if (st.alertOn === 'change') {
    if (prev && prev.hash !== hash) { hit = true; why = st.target === 'element' ? 'The part you are watching changed' : 'The page changed'; body = around(prevText, text) || '(now empty)'; }
  } else if (kw) {
    const was = prev ? prev.has : null;
    if (st.alertOn === 'appears' && has && was !== true) { hit = true; why = `"${st.keyword.trim()}" is on the page`; }
    if (st.alertOn === 'disappears' && !has && was !== false) { hit = true; why = `"${st.keyword.trim()}" has gone from the page`; }
    if (hit) { const i = text.toLowerCase().indexOf(kw); body = i >= 0 ? around('', text.slice(Math.max(0, i - 40))) : around(prevText, text); }
  }
  if (hit) { st.changes = (st.changes || 0) + 1; st.changedAt = now; st.lastWhy = why; }
  await setState(tabId, st);
  if (hit) {
    await alertUser(tabId, why, body);
    if (st.stopOnChange && st.running) await stop(tabId, 'changed');
  }
  return hit;
}
async function alertUser(tabId, why, body) {
  let title = '';
  try { title = (await chrome.tabs.get(tabId)).title || ''; } catch {}
  chrome.notifications.create('rg:' + tabId + ':' + Date.now(), {
    type: 'basic', iconUrl: chrome.runtime.getURL('icons/icon128.png'),
    title: why, message: ((title ? title + '\n' : '') + (body || '')).slice(0, 300), priority: 2,
  }).catch(() => {});
  await run(tabId, (msg) => {
    const g = globalThis;
    if (g.__refreshGeekFlash) g.__refreshGeekFlash();
    const orig = document.title; let on = false;
    const t = setInterval(() => { on = !on; document.title = on ? msg : orig; }, 900);
    const done = () => { clearInterval(t); document.title = orig; g.__refreshGeekFlash = null; removeEventListener('focus', done); };
    g.__refreshGeekFlash = done;
    addEventListener('focus', done);
    setTimeout(done, document.hasFocus() ? 9000 : 300000);
  }, ['\u25CF Changed! ' + (why.length > 40 ? 'RefreshGeek' : why)]);
}
chrome.notifications.onClicked.addListener(async (id) => {
  const m = /^rg:(\d+):/.exec(id);
  chrome.notifications.clear(id);
  if (!m) return;
  try { const t = await chrome.tabs.update(Number(m[1]), { active: true }); await chrome.windows.update(t.windowId, { focused: true }); } catch {}
});

// ---------- remembered sites ----------
async function rules() { return (await chrome.storage.local.get('rules')).rules || {}; }
async function saveRuleIfAny(host, s) {
  if (!host) return;
  const r = await rules();
  if (r[host]) { r[host] = clean(s); await chrome.storage.local.set({ rules: r }); }
}

// ---------- events ----------
chrome.alarms.onAlarm.addListener((a) => { const m = /^r:(\d+)$/.exec(a.name); if (m) locked(Number(m[1]), () => fire(Number(m[1]))); });
chrome.tabs.onRemoved.addListener((tabId) => locked(tabId, () => forget(tabId)));
chrome.tabs.onReplaced.addListener((added, removed) => locked(removed, async () => {
  const st = await getState(removed);
  await forget(removed);
  if (st) { await setState(added, st); if (st.running) schedule(added, st.nextAt); }
}));
chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.status === 'complete') locked(tabId, () => onLoaded(tabId, tab));
});
async function onLoaded(tabId, tab) {
  let st = await getState(tabId);
  const host = hostOf(tab.url || '');
  // A remembered site starts when a tab arrives on it (not on every reload, so Stop sticks).
  if (host && (!st || (st.host && st.host !== host))) {
    const r = (await rules())[host];
    if (r && !(st && st.running)) { await start(tabId, r, host); return; }
  }
  if (!st) return;
  if (host && st.host !== host) { st.host = host; await setState(tabId, st); }
  if (st.running) { schedule(tabId, st.nextAt); await armPage(tabId, st.nextAt, st.stopOnUse); }
  if (!st.pendingCheck) return;
  st.pendingCheck = false; await setState(tabId, st);
  if (st.keepScroll && st.scroll && (st.scroll.x || st.scroll.y)) {
    await run(tabId, (x, y) => {
      let n = 0;
      const go = () => { scrollTo(x, y); if (++n < 12 && Math.abs(scrollY - y) > 2) setTimeout(go, 250); };
      go();
    }, [st.scroll.x, st.scroll.y]);
  }
  if (st.watch) check(tabId);
}

chrome.permissions.onAdded.addListener(async () => {
  // Firefox can close the popup while it asks for permission. The popup leaves a note first, and we finish the job here.
  await new Promise((r) => setTimeout(r, 400));
  const { pending } = await chrome.storage.session.get('pending');
  if (!pending) return;
  await chrome.storage.session.remove('pending');
  await locked(pending.tabId, () => doAction(pending));
});

async function injectPicker(tabId) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ['picker.js'] });
}
async function doAction(m) {
  const tabId = m.tabId;
  switch (m.type) {
    case 'start': return start(tabId, m.settings, m.host);
    case 'update': return update(tabId, m.settings, m.host);
    case 'pick': await update(tabId, m.settings, m.host); await injectPicker(tabId); return true;
    case 'remember': {
      const r = await rules();
      if (m.on) r[m.host] = clean(m.settings); else delete r[m.host];
      await chrome.storage.local.set({ rules: r });
      if (m.on) await update(tabId, m.settings, m.host);
      return true;
    }
  }
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  (async () => {
    const tabId = m.tabId ?? (sender.tab && sender.tab.id);
    switch (m.type) {
      case 'get': {
        const [st, loc] = await Promise.all([getState(tabId), chrome.storage.local.get(['defaults', 'rules'])]);
        return { st, defaults: { ...DEF, ...(loc.defaults || {}) }, rules: loc.rules || {} };
      }
      case 'start': case 'update': case 'pick': case 'remember': return locked(tabId, () => doAction({ ...m, tabId }));
      case 'stop': return locked(tabId, () => stop(tabId, 'user'));
      case 'used': if (sender.tab) { const t = sender.tab.id; await locked(t, async () => { const st = await getState(t); if (st && st.running && st.stopOnUse) await stop(t, 'used'); }); } return true;
      case 'due': if (sender.tab) await locked(sender.tab.id, () => fire(sender.tab.id)); return true;
      case 'picked': {
        if (!sender.tab) return false;
        const t = sender.tab.id;
        return locked(t, async () => update(t, { ...((await getState(t)) || DEF), watch: true, target: 'element', selector: m.selector }));
      }
    }
  })().then(reply, (e) => reply({ error: String(e && e.message || e) }));
  return true;
});

// Wake-up: pick up timers that were running before the background was unloaded.
(async () => {
  const all = await chrome.storage.session.get(null);
  const now = Date.now();
  for (const [k, st] of Object.entries(all)) {
    if (!k.startsWith('tab:') || !st || !st.running) continue;
    const tabId = Number(k.slice(4));
    if (st.nextAt <= now) locked(tabId, () => fire(tabId)); else schedule(tabId, st.nextAt);
  }
  if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ color: '#ffffff' }).catch(() => {});
})();

// After an update, the page offers "See what's new" once (links.js). Nothing opens by itself.
chrome.runtime.onInstalled.addListener((d) => {
  if (d.reason === 'update' && d.previousVersion !== chrome.runtime.getManifest().version) chrome.storage.local.set({ whatsNew: true });
});
