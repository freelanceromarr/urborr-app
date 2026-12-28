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
