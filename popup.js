const $ = (id) => document.getElementById(id);
const DEF = { interval: 30, jitter: 0, hard: false, stopAfter: 0, stopAt: '', keepScroll: false,
  watch: false, target: 'page', selector: '', alertOn: 'change', keyword: '', stopOnChange: false, stopOnUse: false };
const WATCH_RESET = { watch: false, target: 'page', selector: '', alertOn: 'change', keyword: '', stopOnChange: false };
// "?tab=<id>" lets the popup be opened in a normal tab for testing and demo recordings. It only picks which tab to show.
const forced = Number(new URLSearchParams(location.search).get('tab')) || 0;
let tab, tabId, host = '', pattern = '', web = false, S = { ...DEF }, st = null, rules = {};

const send = (m) => chrome.runtime.sendMessage(m);
const pickS = (o) => { const r = {}; for (const k of Object.keys(DEF)) r[k] = o && o[k] !== undefined ? o[k] : DEF[k]; return r; };
function dur(s) {
  if (s < 60) return s + 's';
  if (s < 3600) return Math.floor(s / 60) + 'm' + (s % 60 ? ' ' + (s % 60) + 's' : '');
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h + 'h' + (m ? ' ' + m + 'm' : '');
}
const clock = (t) => new Date(t).toLocaleTimeString('en-GB');

async function init() {
  tab = forced ? await chrome.tabs.get(forced) : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  tabId = tab.id;
  try { const u = new URL(tab.url || ''); if (/^https?:$/.test(u.protocol)) { web = true; host = u.hostname; pattern = `${u.protocol}//${u.hostname}/*`; } } catch {}
  $('host').textContent = host || (tab.title || 'This tab');
  const res = await send({ type: 'get', tabId });
  st = res.st; rules = res.rules || {};
  if (st) S = pickS(st);
  else if (host && rules[host]) S = pickS(rules[host]);
  else S = { ...pickS(res.defaults), ...WATCH_RESET };
  $('remember').checked = !!(host && rules[host]);
  if (!web) {
    for (const id of ['watch', 'keepScroll', 'stopOnUse', 'remember']) $(id).disabled = true;
    $('watchNote').textContent = '';
    $('accessNote').hidden = false;
    $('accessNote').textContent = 'Browser pages can be refreshed, but RefreshGeek is not allowed to read them, so watching, keeping your place, stopping when you use the page and remembering are off here.';
  }
  render(); status();
  setInterval(poll, 1000);
}

function render() {
  const presets = [10, 30, 60, 300, 900];
  const isPreset = presets.includes(S.interval) && !$('customRow').dataset.open;
  for (const b of document.querySelectorAll('#presets button')) {
    b.classList.toggle('on', b.dataset.s === 'custom' ? !isPreset : Number(b.dataset.s) === S.interval && isPreset);
  }
  $('customRow').hidden = isPreset;
  if (document.activeElement !== $('custom')) $('custom').value = S.interval;
  $('jitter').value = S.jitter; $('hard').checked = S.hard; $('stopAfter').value = S.stopAfter; $('stopAt').value = S.stopAt;
  $('keepScroll').checked = S.keepScroll; $('stopOnUse').checked = S.stopOnUse;
  $('watch').checked = S.watch; $('watchBox').classList.toggle('off', !S.watch);
  for (const b of document.querySelectorAll('#target button')) b.classList.toggle('on', b.dataset.t === S.target);
  $('elRow').hidden = S.target !== 'element';
  $('selector').textContent = S.selector || 'Nothing picked yet';
  $('alertOn').value = S.alertOn;
  $('kwRow').hidden = S.alertOn === 'change';
  if (document.activeElement !== $('keyword')) $('keyword').value = S.keyword;
  $('stopOnChange').checked = S.stopOnChange;
  if (S.jitter || S.hard || S.stopAfter || S.stopAt || S.keepScroll || S.stopOnUse) $('more').open = true;
}

function status() {
  const big = $('state'), sub = $('sub'), go = $('go');
  big.className = 'big';
  const now = Date.now();
  const bits = [];
  if (st && st.running) {
    big.textContent = 'Refreshing every ' + dur(st.interval) + (st.jitter ? ' ±' + dur(st.jitter) : '');
    big.classList.add('on');
    bits.push('Next in ' + dur(Math.max(0, Math.ceil((st.nextAt - now) / 1000))));
    bits.push(st.count + (st.count === 1 ? ' refresh' : ' refreshes') + ' so far');
    if (st.stopAfter) bits.push('stops after ' + st.stopAfter);
    if (st.stopAt) bits.push('stops at ' + st.stopAt);
    go.textContent = 'Stop'; go.classList.add('stop');
  } else {
    const n = st && st.note;
    big.textContent = n === 'count' ? 'Done: ' + st.count + ' refreshes' : n === 'time' ? 'Stopped at ' + st.stopAt
      : n === 'changed' ? 'Stopped: change spotted' : n === 'used' ? 'Stopped: you used the page' : n === 'user' ? 'Stopped' : 'Not refreshing';
    bits.push(n ? 'Press Start to go again.' : 'Pick how often, then press Start.');
    go.textContent = 'Start'; go.classList.remove('stop');
  }
  if (st && st.changes) {
    big.classList.remove('on'); big.classList.add('alert');
    bits.push('Change spotted at ' + clock(st.changedAt) + (st.changes > 1 ? ' (' + st.changes + ' so far)' : ''));
  }
  sub.textContent = bits.join(' · ');
  const wn = $('watchNote'); wn.className = 'note';
  if (!web) return;
  if (!S.watch) { wn.textContent = ''; return; }
  if (S.target === 'element' && !S.selector) { wn.textContent = 'Click "Pick on page", then click the part you want to watch.'; return; }
  if (st && st.watchNote === 'noaccess') { wn.classList.add('bad'); wn.textContent = 'RefreshGeek cannot read this page. Turn watching off and on to allow access.'; return; }
  if (st && st.watchNote === 'missing') { wn.classList.add('bad'); wn.textContent = 'The part you picked is not on the page now. Pick it again, or watch the whole page.'; return; }
  if (st && st.last && st.lastCheck) {
    let t = 'Last checked ' + clock(st.lastCheck);
    if (S.alertOn !== 'change' && S.keyword.trim()) t += '. "' + S.keyword.trim() + '" is ' + (st.last.has ? '' : 'not ') + 'on the page.';
    wn.textContent = t;
  } else wn.textContent = st && st.running ? 'Saving a first copy to compare with...' : 'Checks the page after every refresh.';
}

async function poll() {
  const res = await send({ type: 'get', tabId });
  st = res.st;
  if (st && document.activeElement && !/INPUT|SELECT/.test(document.activeElement.tagName)) {
    if (st.selector !== S.selector || st.watch !== S.watch || st.target !== S.target) { S = pickS(st); render(); }
  }
  status();
}

async function save() {
  render();
  st = await send({ type: 'update', tabId, settings: S, host });
  status();
}

function needAccess(action) {
  // Called straight from a click, with no await before permissions.request, so the browser sees the click.
  if (!pattern) return Promise.resolve(false);
  // Firefox may close this popup while it asks, so leave a note for the background to finish the job.
  chrome.storage.session.set({ pending: { ...action, tabId, settings: { ...S }, host } });
  const done = (ok) => { chrome.storage.session.remove('pending'); return !!ok; };
  return chrome.permissions.request({ origins: [pattern] }).then(done, () => done(false));
}

// ----- controls -----
$('presets').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.s === 'custom') { $('customRow').dataset.open = '1'; render(); $('custom').focus(); $('custom').select(); return; }
  delete $('customRow').dataset.open;
  S.interval = Number(b.dataset.s); save();
});
$('custom').addEventListener('change', () => { const v = Math.round(Number($('custom').value)); if (v >= 1) { S.interval = v; save(); } });
$('jitter').addEventListener('change', () => { S.jitter = Math.max(0, Math.round(Number($('jitter').value) || 0)); save(); });
$('hard').addEventListener('change', () => { S.hard = $('hard').checked; save(); });
$('stopAfter').addEventListener('change', () => { S.stopAfter = Math.max(0, Math.round(Number($('stopAfter').value) || 0)); save(); });
$('stopAt').addEventListener('change', () => { S.stopAt = $('stopAt').value || ''; save(); });
$('clearAt').addEventListener('click', () => { S.stopAt = ''; save(); });
$('keepScroll').addEventListener('change', async () => {
  const on = $('keepScroll').checked;
  S.keepScroll = on;
  if (on && !(await needAccess({ type: 'update' }))) { S.keepScroll = false; $('keepScroll').checked = false; return; }
  save();
});
$('stopOnUse').addEventListener('change', async () => {
  const on = $('stopOnUse').checked;
  S.stopOnUse = on;
  if (on && !(await needAccess({ type: 'update' }))) { S.stopOnUse = false; $('stopOnUse').checked = false; return; }
  save();
});
$('watch').addEventListener('change', async () => {
  const on = $('watch').checked;
  S.watch = on;
  if (on && !(await needAccess({ type: 'update' }))) { S.watch = false; $('watch').checked = false; return; }
  save();
});
$('target').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  S.target = b.dataset.t; save();
});
$('alertOn').addEventListener('change', () => { S.alertOn = $('alertOn').value; save(); });
$('keyword').addEventListener('change', () => { S.keyword = $('keyword').value; save(); });
$('stopOnChange').addEventListener('change', () => { S.stopOnChange = $('stopOnChange').checked; save(); });
$('pick').addEventListener('click', async () => {
  S.watch = true; S.target = 'element';
  if (!(await needAccess({ type: 'pick' }))) return;
  await send({ type: 'pick', tabId, settings: S, host });
  if (!forced) window.close();
});
$('remember').addEventListener('change', async () => {
  const on = $('remember').checked;
  if (on && !(await needAccess({ type: 'remember', on: true }))) { $('remember').checked = false; return; }
  await send({ type: 'remember', tabId, host, on, settings: S });
});
$('go').addEventListener('click', async () => {
  if (st && st.running) st = await send({ type: 'stop', tabId });
  else {
    if (S.watch && S.target === 'element' && !S.selector) { $('watchNote').textContent = 'Pick the part to watch first, or choose Whole page.'; $('watchNote').className = 'note bad'; return; }
    st = await send({ type: 'start', tabId, settings: S, host });
  }
  status();
});
$('sites').addEventListener('click', (e) => { e.preventDefault(); chrome.tabs.create({ url: chrome.runtime.getURL('sites.html') }); if (!forced) window.close(); });

init();
