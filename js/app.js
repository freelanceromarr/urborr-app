'use strict';
var S = null, busy = false, screenNow = '';
var app = document.getElementById('app');
function role() { return S.me.role === 'CEO' ? CEO : MEMBER; }

/* ---- Sign in ---- */
function loginScreen(message) {
  S = null; FARM.data = null; FARM.calc = {}; FARM.calcCrop = ''; FARM.f = null; FARM.error = ''; closeDialog();
  app.innerHTML = '<div class="login"><div class="brand">URBORR</div><main><h1>Sign in to your team</h1><p class="muted">Use the Google email your CEO registered for you.</p><div id="google"></div><p class="error" role="alert">' + esc(message || '') + '</p><p class="muted small">Can\'t get in? Ask the CEO to add your email to the team list. <a href="privacy.html">Privacy</a></p></main></div>';
  if (!API.configured()) { loginError('Setup is not finished. Add the two addresses to js/config.js.'); return; }
  loadGoogle();
}
function loginError(m) { var e = app.querySelector('.login .error'); if (e) e.textContent = m; }
function loadGoogle() {
  if (window.google && google.accounts) return showGoogle();
  var s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = showGoogle;
  s.onerror = function () { loginError('Google sign-in could not load. Check your internet and reload the page.'); };
  document.head.appendChild(s);
}
function showGoogle() {
  var box = document.getElementById('google');
  if (!box) return;
  google.accounts.id.initialize({ client_id: window.URBORR_CONFIG.GOOGLE_CLIENT_ID, callback: signIn });
  google.accounts.id.renderButton(box, { theme: 'filled_black', size: 'large', text: 'continue_with', width: 300 });
}
async function signIn(r) {
  loginError('Signing you in');
  try { var d = await API.call('login', { credential: r.credential }); API.keep(d.session); S = d.state; location.hash = ''; render(); }
  catch (e) { loginError(e.message); }
}

/* ---- Drawing the page ---- */
function render(keepScroll) {
  var name = location.hash.slice(1), farm = name.indexOf('farm') === 0, R = role(), nav = farm ? FARM.nav(S) : R.nav(S);
  if (!nav.some(function (n) { return n[0] === name; }) && !(!farm && R === CEO && (name === 'profile' || name === 'teamwork')) && !(farm && S.me.farm && name === 'farm-crop')) name = nav[0][0];
  var current = R === CEO && name === 'profile' ? 'team' : name === 'teamwork' ? 'dashboard' : name === 'farm-crop' ? 'farm-crops' : name;
  var links = function (short) { return nav.filter(function (n) { return !short || n[0] !== 'alerts'; }).map(function (n) { return '<a href="#' + n[0] + '"' + (n[0] === current ? ' aria-current="page"' : '') + '><span>' + esc(short ? n[3] || n[1] : n[1]) + '</span>' + (n[2] ? '<em>' + n[2] + '</em>' : '') + '</a>'; }).join(''); };
  app.innerHTML = '<div class="shell"><aside><div class="logo"><div class="brand">URBORR</div><small>' + (farm ? 'Farm finance' : 'Team tasks') + '</small></div><div class="switch" role="group" aria-label="Section"><a href="#' + R.nav(S)[0][0] + '"' + (farm ? '' : ' aria-current="true"') + '>Team</a><a href="#' + FARM.nav(S)[0][0] + '"' + (farm ? ' aria-current="true"' : '') + '>Farm</a></div><nav aria-label="Main">' + links() + '</nav><div class="who">' + R.nav(S).filter(function (n) { return n[0] === 'alerts'; }).map(function (n) { return '<a class="bell" href="#alerts">Alerts' + (n[2] ? ' (' + n[2] + ')' : '') + '</a>'; }).join('') + '<strong>' + esc(S.me.name) + '</strong><button type="button" class="link" data-do="signOut">Sign out</button></div></aside><main id="main">' + (farm ? FARM.draw(S, name) : R[name](S)) + '</main><nav class="bottom" aria-label="Main, phone">' + links(1) + '</nav></div>';
  if (!keepScroll || name !== screenNow) window.scrollTo(0, 0);
  var came = screenNow !== name;
  screenNow = name;
  if (farm && !FARM.error && (!FARM.data || (came && Date.now() - FARM.at > 60000))) FARM.load();
  if (R === CEO && name === 'reports' && !CEO.report) loadReport();
  if ((name === 'activity' || name === 'alerts') && S.alerts.some(function (a) { return a.unread; })) API.call('markRead').then(function (d) { S = d.state; }).catch(function () { /* they stay marked as new */ });
}
async function loadReport() {
  try { CEO.report = (await API.call('report', CEO.reportFilters)).result; if (screenNow === 'reports') render(true); }
  catch (e) { problem(e); }
}
function problem(e, form) {
  if (e.code === 'AUTH') { API.keep(null); loginScreen(e.message); return; }
  var box = form && form.querySelector('.error');
  if (box) { box.textContent = e.message; box.scrollIntoView({ block: 'nearest' }); } else toast(e.message, true);
}
/** Saves something. A success message appears only after the backend confirms it. */
async function save(action, data, form, button) {
  if (busy) return false;
  busy = true;
  document.body.classList.add('busy');
  var old = button && button.textContent;
  if (button) { button.disabled = true; button.textContent = 'Saving'; }
  var box = form && form.querySelector('.error');
  if (box) box.textContent = '';
  try {
    var d = await API.call(action, data);
    S = d.state; CEO.report = null;
    if (d.result.farm) FARM.take(d.result.farm);
    if (action === 'createTask') { CEO.form = false; CEO.draft = ''; }
    if (action === 'takeTask') MEMBER.taskId = data.taskId;
    closeDialog(); render(true); toast(d.result.message);
    return true;
  } catch (e) {
    if (button) { button.disabled = false; button.textContent = old; }
    problem(e, form);
    // Someone else changed it first: show the newest data behind the message.
    if (e.code === 'CONFLICT' && S) { try { S = (await API.call('state')).state; if (!document.getElementById('dialog').open) { render(true); toast(e.message, true); } } catch (e2) { /* keep the first message */ } }
    return false;
  } finally { busy = false; document.body.classList.remove('busy'); }
}

/* ---- Clicks ---- */
function byId(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }
var DO = {
  closeDialog: closeDialog,
  signOut: function () { API.call('logout').catch(function () { /* the session also ends by itself */ }); API.keep(null); if (window.google && google.accounts) google.accounts.id.disableAutoSelect(); loginScreen(); },
  newTask: function () { CEO.form = true; if (screenNow === 'tasks') render(); else location.hash = 'tasks'; },
  hideTaskForm: function () { CEO.form = false; CEO.draft = ''; render(); },
  openTask: async function (b) {
    try { var d = (await API.call('taskDetails', { taskId: b.dataset.id })).result; openDialog(d.task.title, CEO.taskDialog(S, d.task, d.updates)); } catch (e) { problem(e); }
  },
  cancelTask: function (b) { confirmBox('Cancel this task?', 'It leaves the progress totals and the member is told. Its history stays, and any unpaid loss for it is waived.', 'cancelTask', b.dataset.id, 'Cancel this task'); },
  deleteTask: function (b) { confirmBox('Delete this task?', 'This removes the task for good. You cannot undo it.', 'deleteTask', b.dataset.id, 'Delete task'); },
  decide: function (b) { save('decideRequest', { requestId: b.dataset.id, decision: b.dataset.value }, null, b); },
  editMember: function (b) { var m = byId(S.members, b.dataset.id); openDialog('Edit ' + m.name, CEO.memberForm(m)); },
  openProfile: function (b) { CEO.profileId = b.dataset.id; if (screenNow === 'profile') render(); else location.hash = 'profile'; },
  addLoss: function (b) { openDialog('Add a loss', CEO.lossForm(S, byId(S.tasks, b.dataset.id), b.dataset.member)); },
  payLoss: function (b) { var l = byId(S.losses, b.dataset.id); openDialog('Record a payment', '<form class="stack" data-submit="settleLoss"><input type="hidden" name="lossId" value="' + esc(l.id) + '"><input type="hidden" name="how" value="pay"><p>Only record money you have already received. If it is paid in full, the member no longer has to do <b>' + esc(l.title) + '</b> and the task goes back to the board.</p>' + input('Amount received in taka (owed ' + money(l.balance) + ')', 'amount', l.balance, 'type="number" min="0.01" step="any" max="' + l.balance + '" required') + input('Note (optional)', 'note', '', 'maxlength="1000" placeholder="bKash, 5 January"') + '<p class="error" role="alert"></p><div class="actions"><button class="btn">Record payment</button></div></form>'); },
  waiveLoss: function (b) { var l = byId(S.losses, b.dataset.id); openDialog('Waive this loss', '<form class="stack" data-submit="settleLoss"><input type="hidden" name="lossId" value="' + esc(l.id) + '"><input type="hidden" name="how" value="waive"><p>The member will no longer owe ' + money(l.balance) + ' for <b>' + esc(l.title) + '</b>. They still have the task.</p>' + area('Reason', 'note', '', 'required maxlength="1000"') + '<p class="error" role="alert"></p><div class="actions"><button class="btn">Waive loss</button></div></form>'); },
  exportReport: function () {
    var a = document.createElement('a'), url = URL.createObjectURL(new Blob([CEO.csv()], { type: 'text/csv;charset=utf-8' }));
    a.href = url; a.download = 'urborr-report-' + CEO.reportFilters.from + '-to-' + CEO.reportFilters.to + '.csv'; a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  },
  goProgress: function (b) { MEMBER.taskId = b.dataset.id; location.hash = 'progress'; },
  takeTask: function (b) { var t = byId(S.board, b.dataset.id); openDialog(t.title, MEMBER.takeDialog(S, t)); },
  askException: function (b) { openDialog('Ask for an exception', MEMBER.reasonDialog('requestException', byId(S.board, b.dataset.id), 'Why should you take it?', 'Send request')); },
  askTime: function (b) { var t = byId(S.tasks, b.dataset.id); openDialog('Ask for more time', MEMBER.reasonDialog('requestExtension', t, 'Why do you need more time?', 'Send request', input('New deadline (now ' + day(t.due) + ')', 'deadline', '', 'type="date" required min="' + S.today + '"'))); },
  release: function (b) { openDialog('Release this task', MEMBER.reasonDialog('releaseTask', byId(S.tasks, b.dataset.id), 'Why are you giving it back?', 'Release task', '<p>The task goes back to the board at 0%, unless others are working on it too. Your history is kept.</p>')); },
  step: function (b) { setPct(Number(b.dataset.value)); }
};
Object.keys(FARM_DO).forEach(function (k) { DO[k] = FARM_DO[k]; });
function confirmBox(title, text, action, id, button) { openDialog(title, '<form class="stack" data-submit="' + action + '"><input type="hidden" name="taskId" value="' + esc(id) + '"><p>' + esc(text) + '</p><p class="error" role="alert"></p><div class="actions"><button class="btn danger">' + esc(button) + '</button><button type="button" class="btn plain" data-do="closeDialog">Keep it</button></div></form>'); }
function setPct(v, from) {
  if (!isFinite(v)) return;
  v = Math.max(0, Math.min(100, Math.round(v)));
  var ex = document.getElementById('exact'), sl = document.getElementById('slider');
  if (from !== ex) ex.value = v;
  if (from !== sl) sl.value = v;
  document.getElementById('pct').textContent = v + '%';
  document.querySelector('#pctbar i').style.width = v + '%';
  document.querySelectorAll('.step').forEach(function (b) { var on = Number(b.dataset.value) === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
document.addEventListener('click', function (e) { var b = e.target.closest('[data-do]'); if (b && !b.disabled) DO[b.dataset.do](b); });
document.addEventListener('submit', async function (e) {
  var form = e.target, action = form.dataset.submit;
  if (!action) return;
  e.preventDefault();
  var data = formData(form), button = e.submitter || form.querySelector('button.btn');
  if (action === 'reviewSubmission') data.decision = button.value;
  if (action === 'saveAvailability') { data.days = WEEKDAYS.map(function (d, i) { return { hours: data['h' + i], period: data['p' + i] }; }); }
  if (action === 'report') { CEO.reportFilters = data; try { button.disabled = true; CEO.report = (await API.call('report', data)).result; render(true); } catch (x) { button.disabled = false; problem(x, form); } return; }
  save(action, data, form, button);
});
document.addEventListener('input', function (e) {
  if (e.target.id === 'slider' || (e.target.id === 'exact' && e.target.value !== '')) setPct(Number(e.target.value), e.target);
  if (/^h\d$/.test(e.target.name || '')) { var n = 0; e.target.form.querySelectorAll('.days input').forEach(function (i) { n += Number(i.value) || 0; }); document.getElementById('total').textContent = Math.round(n * 10) / 10 + ' h'; }
});
document.addEventListener('change', function (e) {
  var box = e.target.closest('[data-filters]');
  if (!box) return;
  var kind = box.dataset.filters, name = e.target.name;
  if (kind === 'ceo') CEO.filters[name] = e.target.value;
  if (kind === 'member') MEMBER.filters[name] = e.target.value;
  if (kind === 'task') MEMBER.taskId = e.target.value;
  if (kind === 'week') MEMBER.week = e.target.value;
  if (kind === 'farm') {
    FARM.f[name] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (name === 'season') FARM.f.sel = [];
    if (FARM.f.from && FARM.f.to && FARM.f.from > FARM.f.to) FARM.f[name === 'from' ? 'to' : 'from'] = FARM.f[name];
  }
  if (kind === 'farm-calc') FARM.calcCrop = e.target.value;
  if (kind === 'farm-approvals') FARM.pendingCrop = e.target.value;
  if (kind === 'ceo' && CEO.form) { // Redraw only the list, so a half-written task is not lost.
    var tmp = document.createElement('div'); CEO.form = false; tmp.innerHTML = CEO.tasks(S); CEO.form = true;
    box.closest('section').replaceWith(tmp.querySelector('[data-filters]').closest('section'));
  } else render(true);
  var again = document.querySelector('[data-filters] [name="' + name + '"]'); if (again) again.focus();
});
window.addEventListener('hashchange', function () { if (S) { closeDialog(); render(); } });
window.addEventListener('offline', function () { toast('You are offline. Changes cannot be saved until you reconnect.', true); });

/* ---- Start ---- */
(async function () {
  API.init();
  if (!API.session || !API.configured()) { loginScreen(); return; }
  try { S = (await API.call('state')).state; render(); }
  catch (e) {
    if (e.code === 'AUTH') { API.keep(null); loginScreen(e.message); }
    else app.innerHTML = '<div class="login"><div class="brand">URBORR</div><main><h1>We could not load your data</h1><p>' + esc(e.message) + '</p><a class="btn" href="">Try again</a></main></div>';
  }
})();
