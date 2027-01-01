'use strict';
// Small helpers shared by every screen.
function esc(v) { return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
var WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
function day(d, year) {
  var m = /^(\d{4})-(\d\d)-(\d\d)(?: (\d\d:\d\d))?/.exec(d || '');
  if (!m) return esc(d) || 'Not set';
  return Number(m[3]) + ' ' + MONTHS[m[2] - 1].slice(0, 3) + (year ? ' ' + m[1] : '') + (m[4] ? ', ' + m[4] : '');
}
function longDay(d) { var x = new Date(d + 'T00:00:00Z'); return WEEKDAYS[(x.getUTCDay() + 6) % 7] + ' ' + x.getUTCDate() + ' ' + MONTHS[x.getUTCMonth()] + ' ' + x.getUTCFullYear(); }
function money(n) { return '\u09F3' + (Number(n) || 0).toLocaleString('en-US'); }
function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many || one + 's'); }
function slug(s) { return String(s).toLowerCase().replace(/\s+/g, '-'); }
function chip(status) { return '<span class="chip s-' + slug(status) + '">' + esc(status) + '</span>'; }
function bar(pct, status, big) { return '<div class="bar' + (big ? ' big' : '') + ' s-' + slug(status || 'In Progress') + '" role="img" aria-label="' + Number(pct) + ' percent"><i style="width:' + Number(pct) + '%"></i></div>'; }
function safeLink(url, label) { return /^https?:\/\//i.test(url || '') ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>' : ''; }
function options(list, value) {
  return list.map(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('');
}
var fieldNo = 0;
function field(label, control) { var id = 'f' + (++fieldNo); return '<div class="field"><label for="' + id + '">' + esc(label) + '</label>' + control.replace(/^<(\w+)/, '<$1 id="' + id + '"') + '</div>'; }
function input(label, name, value, attrs) { return field(label, '<input name="' + name + '" value="' + esc(value) + '" ' + (attrs || '') + '>'); }
function select(label, name, list, value, attrs) { return field(label, '<select name="' + name + '" ' + (attrs || '') + '>' + options(list, value) + '</select>'); }
function area(label, name, value, attrs) { return field(label, '<textarea name="' + name + '" rows="3" ' + (attrs || '') + '>' + esc(value) + '</textarea>'); }
function facts(list) { return '<dl class="facts">' + list.map(function (f) { return '<div><dt>' + esc(f[0]) + '</dt><dd>' + (f[2] ? f[1] : esc(f[1])) + '</dd></div>'; }).join('') + '</dl>'; }
function stat(n, label, warn) { return '<div class="' + (warn && n ? 'warn' : '') + '"><b>' + esc(n) + '</b><span>' + esc(label) + '</span></div>'; }
function table(heads, rows, empty) {
  if (!rows.length) return '<p class="muted">' + esc(empty || 'Nothing here yet.') + '</p>';
  return '<div class="scroll" tabindex="0" role="region" aria-label="' + esc(heads[0]) + ' table"><table><thead><tr>' + heads.map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return i ? '<td>' + c + '</td>' : '<th scope="row">' + c + '</th>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
}
function columns(list, label) {
  var max = Math.max.apply(null, [1].concat(list.map(function (x) { return x.n; })));
  return '<div class="columns" role="img" aria-label="' + esc(list.map(function (x) { return label(x.label) + ': ' + x.n; }).join(', ')) + '">' + list.map(function (x) { return '<div><b>' + x.n + '</b><i style="height:' + Math.max(2, Math.round(x.n / max * 120)) + 'px"></i><span>' + esc(label(x.label)) + '</span></div>'; }).join('') + '</div>';
}
function head(title, sub, action) { return '<header class="top"><div><h1>' + esc(title) + '</h1><p class="muted">' + esc(sub) + '</p></div>' + (action || '') + '</header>'; }
function formData(form) {
  var o = {};
  Array.prototype.forEach.call(form.elements, function (e) { if (e.name) o[e.name] = e.type === 'checkbox' ? e.checked : e.value; });
  return o;
}
function toast(message, bad) {
  var t = document.getElementById('toast');
  t.textContent = message; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(function () { t.className = ''; }, bad ? 9000 : 5000);
}
function openDialog(title, body) {
  var d = document.getElementById('dialog');
  d.setAttribute('aria-label', title);
  d.innerHTML = '<div class="dialog-head"><h2>' + esc(title) + '</h2><button type="button" class="btn plain" data-do="closeDialog">Close</button></div>' + body;
  if (!d.open) d.showModal();
}
function closeDialog() { var d = document.getElementById('dialog'); if (d.open) d.close(); d.innerHTML = ''; }
function alertsScreen(s) {
  return '<section class="card"><h2>Alerts</h2>' + (s.alerts.length ? s.alerts.map(function (a) { return '<div class="row"><div><strong>' + esc(a.type) + (a.unread ? ' <span class="chip s-in-progress">New</span>' : '') + '</strong><div>' + esc(a.message) + '</div><div class="muted small">' + day(a.date) + '</div></div></div>'; }).join('') : '<p class="muted">No alerts yet.</p>') + '</section>';
}

/* One person's profile: the CEO sees everyone's, a member sees only their own. */
function profileView(p) {
  var x = p.stats, open = p.losses.filter(function (l) { return l.status === 'Owed'; }), done = p.losses.filter(function (l) { return l.status !== 'Owed'; }), late = p.tasks.filter(function (t) { return t.overdue; });
  return '<section class="hero"><div><strong class="giant' + (x.owed ? ' owes' : '') + '">' + money(x.owed) + '</strong><div>' + (p.ceo ? 'owed by ' + esc(p.name) : 'you owe') + '</div></div><div class="grow"><p>' + (x.owed ? 'Each amount clears when the task is finished and approved, or when it is paid.' : 'Nothing is owed.') + '</p></div></section>' +
    '<section class="stats">' + stat(x.tasks, 'Tasks') + stat(x.completed, 'Completed') + stat(late.length, 'Overdue', 1) + stat(x.average + '%', 'Average progress') + stat(x.onTime === null ? '-' : x.onTime + '%', 'On time') + stat(x.spent + ' h', 'Hours spent') + '</section>' +
    '<section class="card"><h2>Money owed</h2>' + (open.length ? open.map(function (l) {
      var t = p.tasks.filter(function (k) { return k.id === l.taskId; })[0];
      return '<div class="row"><div class="grow"><strong>' + esc(l.title) + ': ' + money(l.balance) + '</strong>' + (l.paid ? '<div>' + money(l.paid) + ' of ' + money(l.amount) + ' paid</div>' : '') + '<div>' + esc(l.reason) + '</div><div class="muted small">Added ' + day(l.date) + '</div></div><div class="actions">' +
        (p.ceo ? '<button type="button" class="btn" data-do="payLoss" data-id="' + esc(l.id) + '">Record payment</button><button type="button" class="btn plain" data-do="waiveLoss" data-id="' + esc(l.id) + '">Waive</button>' : t && t.status !== 'Pending Review' ? '<button type="button" class="btn" data-do="goProgress" data-id="' + esc(l.taskId) + '">Finish the task</button><span class="muted">or pay the CEO ' + money(l.balance) + '</span>' : '<span class="muted">' + (t ? 'Waiting for the CEO to review your work' : 'Pay the CEO ' + money(l.balance)) + '</span>') + '</div></div>';
    }).join('') : '<p class="muted">Nothing owed.</p>') + '</section>' +
    '<section class="card"><h2>Tasks</h2>' + table(['Task', 'Deadline', 'Status', 'Progress', 'Loss if not done', p.ceo ? 'Action' : ''], p.tasks.map(function (t) {
      var charged = open.some(function (l) { return l.taskId === t.id; });
      return [esc(t.title), '<span class="' + (t.overdue ? 'late' : '') + '">' + day(t.due) + (t.overdue ? ', overdue' : '') + '</span>', chip(t.status), '<b>' + t.pct + '%</b>' + bar(t.pct, t.status), t.loss ? money(t.loss) : '-', p.ceo && t.overdue && t.loss && !charged ? '<button type="button" class="btn danger" data-do="addLoss" data-id="' + esc(t.id) + '" data-member="' + esc(p.id) + '">Add loss</button>' : charged ? 'Loss added' : ''];
    }), 'No tasks yet.') + '</section>' +
    (done.length ? '<section class="card"><h2>Settled before</h2>' + table(['Task', 'Amount', 'Paid', 'Result', 'Date', 'Note'], done.map(function (l) { return [esc(l.title), money(l.amount), money(l.paid), esc(l.status), day(l.settled), esc(l.note || '-')]; })) + '</section>' : '');
}

/* Everyone's work progress. All members can see this page. */
function teamView(s) {
  var list = (s.team || []).slice().sort(function (a, b) { return a.id === s.me.id ? -1 : b.id === s.me.id ? 1 : a.name < b.name ? -1 : 1; });
  if (!list.length) return '<section class="card"><p class="muted">No team members yet.</p></section>';
  return '<div class="team">' + list.map(function (m) {
    return '<section class="card stack"><div><h2 class="big">' + esc(m.name) + (m.id === s.me.id ? ' (you)' : '') + '</h2><p class="muted">' + esc(m.department) + '</p></div><div class="pct">' + bar(m.average, 'In Progress', 1) + '<b>' + m.average + '%</b></div>' +
      '<p class="sums"><span><b>' + m.completed + '</b> of ' + m.total + ' completed</span><span class="' + (m.overdue ? 'late' : '') + '"><b>' + m.overdue + '</b> overdue</span><span><b>' + (m.onTime === null ? '-' : m.onTime + '%') + '</b> on time</span></p>' +
      (m.tasks.length ? '<div>' + m.tasks.map(function (t) {
        return '<div class="work"><div class="between"><strong>' + esc(t.title) + '</strong>' + chip(t.status) + '</div><div class="pct">' + bar(t.pct, t.status) + '<b>' + t.pct + '%</b></div><div class="small ' + (t.overdue ? 'late' : 'muted') + '">Due ' + day(t.due) + (t.overdue ? ', overdue' : '') + '</div></div>';
      }).join('') + '</div>' : '<p class="muted">No tasks yet.</p>') + '</section>';
  }).join('') + '</div>';
}
