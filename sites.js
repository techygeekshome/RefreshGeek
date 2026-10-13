const list = document.getElementById('list');
function dur(s) { return s < 60 ? s + 's' : s < 3600 ? Math.round(s / 6) / 10 + 'm' : Math.round(s / 360) / 10 + 'h'; }
function describe(r) {
  const b = ['every ' + dur(r.interval) + (r.jitter ? ' ±' + dur(r.jitter) : '')];
  if (r.hard) b.push('hard refresh');
  if (r.stopAfter) b.push('stop after ' + r.stopAfter);
  if (r.stopAt) b.push('stop at ' + r.stopAt);
  if (r.keepScroll) b.push('keep my place');
  if (r.stopOnUse) b.push('stop when I use the page');
  if (r.watch) {
    const what = r.target === 'element' ? 'watch ' + r.selector : 'watch whole page';
    const when = r.alertOn === 'change' ? '' : r.alertOn === 'appears' ? ', alert when "' + r.keyword + '" appears' : ', alert when "' + r.keyword + '" disappears';
    b.push(what + when + (r.stopOnChange ? ', then stop' : ''));
  }
  return b.join(' · ');
}
async function draw() {
  const { rules = {} } = await chrome.storage.local.get('rules');
  list.textContent = '';
  const hosts = Object.keys(rules).sort();
  document.getElementById('empty').hidden = hosts.length > 0;
  for (const h of hosts) {
    const tr = document.createElement('tr');
    const a = document.createElement('td'); a.textContent = h; a.style.fontWeight = '700';
    const b = document.createElement('td'); b.textContent = describe(rules[h]);
    const c = document.createElement('td'); const btn = document.createElement('button'); btn.className = 'small'; btn.textContent = 'Remove';
    btn.addEventListener('click', async () => {
      const cur = (await chrome.storage.local.get('rules')).rules || {};
      delete cur[h]; await chrome.storage.local.set({ rules: cur });
      const st = await chrome.storage.session.get(null);
      const inUse = Object.entries(st).some(([k, v]) => k.startsWith('tab:') && v && v.host === h && (v.watch || v.keepScroll || v.stopOnUse));
      if (!inUse) for (const p of ['https://', 'http://']) chrome.permissions.remove({ origins: [p + h + '/*'] }).catch(() => {});
      draw();
    });
    c.appendChild(btn); tr.append(a, b, c); list.appendChild(tr);
  }
}
draw();
