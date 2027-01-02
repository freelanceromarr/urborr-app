'use strict';
var CEO = {
  nav: function (s) {
    var waiting = s.requests.filter(function (r) { return r.status === 'Pending'; }).length;
    return [['dashboard', 'Dashboard', 0, 'Home'], ['tasks', 'Tasks'], ['review', 'Review work', s.pending.length, 'Review'], ['team', 'Team and requests', waiting, 'Team'], ['reports', 'Reports'], ['activity', 'Activity', s.alerts.filter(function (a) { return a.unread; }).length]];
  },
  filters: { status: '', category: '', priority: '', member: '' }, form: false, draft: '', report: null, reportFilters: null,

  teamwork: function (s) { return head('Team progress', 'This is what every member sees', '<a class="btn plain" href="#dashboard">Back to dashboard</a>') + teamView(s); },
  profileId: null,
  profile: function (s) {
    var id = this.profileId, m = s.members.filter(function (x) { return x.id === id; })[0];
    if (!m) return this.team(s);
    return head(m.name, m.department + ', ' + m.email, '<a class="btn plain" href="#team">Back to team</a>') + profileView({ ceo: true, id: m.id, name: m.name, stats: m.stats, tasks: s.tasks.filter(function (t) { return t.memberIds.indexOf(m.id) >= 0; }), losses: s.losses.filter(function (l) { return l.memberId === m.id; }) });
  },
  nameLink: function (m) { return m.role === 'CEO' ? esc(m.name) : '<button type="button" class="link" data-do="openProfile" data-id="' + esc(m.id) + '">' + esc(m.name) + '</button>'; },
  lossForm: function (s, t, memberId) {
    var who = s.members.filter(function (m) { return t.memberIds.indexOf(m.id) >= 0; }).map(function (m) { return [m.id, m.name]; });
    return '<form class="stack" data-submit="addLoss"><input type="hidden" name="taskId" value="' + esc(t.id) + '"><p><b>' + esc(t.title) + '</b> was due ' + day(t.due) + ' and is at ' + t.pct + '%.</p><div class="grid">' + select('Member', 'memberId', who, memberId) + input('Amount in taka (up to ' + money(t.loss) + ')', 'amount', t.loss, 'type="number" min="1" step="any" max="' + t.loss + '" required') + '</div>' + area('Reason', 'reason', 'The task was not done by the deadline.', 'required maxlength="1000"') + '<p class="muted">The member gets an email. The loss clears by itself if they finish the task and you approve it.</p><p class="error" role="alert"></p><div class="actions"><button class="btn danger">Add loss</button></div></form>';
  },

  dashboard: function (s) {
    var c = s.counts, late = s.tasks.filter(function (t) { return t.overdue; }), waiting = s.requests.filter(function (r) { return r.status === 'Pending'; });
    var live = s.tasks.filter(function (t) { return t.status !== 'Cancelled'; }), shown = live.filter(function (t) { return t.status !== 'Completed'; }).concat(live.filter(function (t) { return t.status === 'Completed'; })).slice(0, 12);
    var needs = s.pending.map(function (p) { return [p.title, p.member + ' submitted it for review', 'review', 'Review work']; })
      .concat(late.slice(0, 4).map(function (t) { return [t.title, 'Was due ' + day(t.due) + ', at ' + t.pct + '%. ' + (t.members || 'Not assigned'), 'tasks', 'Open tasks', 1]; }));
    if (waiting.length) needs.push([plural(waiting.length, 'request') + ' waiting', 'Your team is waiting for an answer', 'team', 'See requests']);
    return head('Team progress', longDay(s.today), '<button type="button" class="btn" data-do="newTask">Create task</button>') +
      '<section class="hero"><div><strong class="giant">' + s.progress.weighted + '%</strong><div>Weighted progress</div><small>Bigger tasks count for more</small></div><div class="grow">' + bar(s.progress.weighted, 'In Progress', 1) + '<p class="hero-facts"><span><b>' + s.progress.average + '%</b> average progress</span><span><b>' + s.progress.hours + ' h</b> estimated work</span><span><b>' + s.spent + ' h</b> spent so far</span></p></div></section>' +
      '<section class="stats" aria-label="Task counts">' + stat(c.total, 'Total tasks') + stat(c.Available, 'Available') + stat(c.withOwner, 'Assigned') + stat(c['In Progress'], 'In progress') + stat(c['Pending Review'], 'Pending review') + stat(c['Revision Required'], 'Revision required') + stat(c.Completed, 'Completed') + stat(c.overdue, 'Overdue', 1) + '</section>' +
      '<div class="split"><section class="card wide"><h2>Progress by task</h2>' + (shown.length ? '<div class="lines">' + shown.map(function (t) { return '<div><span>' + esc(t.title) + '</span>' + bar(t.pct, t.status) + '<b>' + t.pct + '%</b></div>'; }).join('') + '</div><p class="legend"><span class="s-in-progress"><i></i>In progress</span><span class="s-pending-review"><i></i>Pending review</span><span class="s-revision-required"><i></i>Revision required</span><span class="s-completed"><i></i>Completed</span></p>' + (live.length > shown.length ? '<a href="#tasks">See all ' + live.length + ' tasks</a>' : '') : '<p class="muted">No tasks yet. Create the first one.</p>') + '</section>' +
      '<section class="card"><h2>Needs you</h2>' + (needs.length ? needs.map(function (n) { return '<div class="row"><div><strong>' + esc(n[0]) + '</strong><div class="' + (n[4] ? 'late' : 'muted') + '">' + esc(n[1]) + '</div><a href="#' + n[2] + '">' + esc(n[3]) + '</a></div></div>'; }).join('') : '<p class="muted">Nothing is waiting for you.</p>') + '</section></div>' +
      '<section class="card"><div class="between"><h2>Team this week</h2><a href="#teamwork">See team progress</a></div>' + table(['Name', 'Available', 'Committed', 'Remaining', 'Tasks', 'Completed', 'Avg progress', 'In review', 'Spent', 'On time', 'Owes'], s.members.filter(function (m) { return m.role === 'Member' && m.status === 'Active'; }).map(function (m) {
        var k = m.capacity, x = m.stats;
        return [CEO.nameLink(m), k.declared ? k.available + ' h' : 'Not set', k.committed + ' h', k.declared ? k.remaining + ' h' : '-', x.tasks, x.completed, x.average + '%', x.pending, x.spent + ' h', x.onTime === null ? '-' : x.onTime + '%', '<span class="' + (x.owed ? 'late' : '') + '">' + money(x.owed) + '</span>'];
      }), 'No team members yet. Add them under Team and requests.') + '</section>';
  },

  taskForm: function (s, t) {
    var x = t || { priority: 'Medium', hours: '', collab: false, category: this.draft || '' }, cats = {};
    ['Video', 'Design', 'Farm', 'Planning', 'Finance'].concat(s.tasks.map(function (k) { return k.category; })).forEach(function (c) { cats[c] = 1; });
    var people = [['', 'Leave open on the task board']].concat(s.members.filter(function (m) { return m.role === 'Member' && m.status === 'Active'; }).map(function (m) { return [m.id, m.name + (m.capacity.declared ? ' (' + m.capacity.remaining + ' h free)' : ' (hours not set)')]; }));
    return '<form data-submit="' + (t ? 'updateTask' : 'createTask') + '" class="stack">' + (t ? '<input type="hidden" name="taskId" value="' + esc(t.id) + '">' : '') + '<div class="grid">' +
      input('Task title', 'title', x.title, 'required maxlength="150"') + input('Category', 'category', x.category, 'required maxlength="60" list="cats"') + '<datalist id="cats">' + options(Object.keys(cats)) + '</datalist>' +
      select('Priority', 'priority', ['High', 'Medium', 'Low'], x.priority) + input('Estimated hours', 'hours', x.hours, 'type="number" min="0.5" max="500" step="0.5" required') + input('Deadline', 'deadline', x.deadline, 'type="date" required' + (t ? '' : ' min="' + s.today + '"')) +
      (!t || t.status === 'Available' ? select('Assign to', 'memberId', people, '') : '') + input('Loss if not done, in taka (optional)', 'lossValue', x.loss || '', 'type="number" min="0" step="any" placeholder="500"') + input('Required skills', 'skills', x.skills, 'maxlength="300"') + input('What must be delivered', 'requirements', x.requirements, 'required maxlength="2000"') + '</div>' +
      area('Description', 'description', x.description, 'required maxlength="3000"') + '<label class="check"><input type="checkbox" name="collab"' + (x.collab ? ' checked' : '') + '>Let more than one member join this task</label><p class="error" role="alert"></p><div class="actions"><button class="btn">' + (t ? 'Save changes' : 'Create task') + '</button><button type="button" class="btn plain" data-do="' + (t ? 'closeDialog' : 'hideTaskForm') + '">Cancel</button></div></form>';
  },
  tasks: function (s) {
    var f = this.filters, cats = {};
    s.tasks.forEach(function (t) { cats[t.category] = 1; });
    var list = s.tasks.filter(function (t) { return (!f.status || (f.status === 'Overdue' ? t.overdue : t.status === f.status)) && (!f.category || t.category === f.category) && (!f.priority || t.priority === f.priority) && (!f.member || t.memberIds.indexOf(f.member) >= 0); });
    return head('Tasks', plural(s.counts.total, 'task') + ', ' + s.counts.Available + ' open for the team to pick', this.form ? '' : '<button type="button" class="btn" data-do="newTask">Create task</button>') +
      (this.form ? '<section class="card"><h2>New task</h2>' + this.taskForm(s) + '</section>' : '') +
      '<section class="card"><div class="grid tight" data-filters="ceo">' + select('Status', 'status', [['', 'All statuses'], 'Available', 'Assigned', 'In Progress', 'Pending Review', 'Revision Required', 'Completed', 'Cancelled', 'Overdue'], f.status) + select('Category', 'category', [['', 'All categories']].concat(Object.keys(cats)), f.category) + select('Priority', 'priority', [['', 'All priorities'], 'High', 'Medium', 'Low'], f.priority) + select('Member', 'member', [['', 'All members']].concat(s.members.filter(function (m) { return m.role === 'Member'; }).map(function (m) { return [m.id, m.name]; })), f.member) + '</div>' +
      table(['Task', 'Priority', 'Hours', 'Deadline', 'Member', 'Status', 'Progress'], list.map(function (t) {
        return ['<button type="button" class="link" data-do="openTask" data-id="' + esc(t.id) + '">' + esc(t.title) + '</button><div class="muted small">' + esc(t.id) + ', ' + esc(t.category) + (t.loss ? ', loss ' + money(t.loss) : '') + '</div>', esc(t.priority), t.hours + ' h', '<span class="' + (t.overdue ? 'late' : '') + '">' + day(t.due) + (t.overdue ? ', overdue' : '') + '</span>', esc(t.members || 'Not assigned'), chip(t.status), '<b>' + t.pct + '%</b>' + bar(t.pct, t.status)];
      }), s.tasks.length ? 'No tasks match these filters.' : 'No tasks yet.') + '</section>';
  },
  taskDialog: function (s, t, updates) {
    var open = ['Completed', 'Cancelled'].indexOf(t.status) < 0;
    return '<div class="stack"><div>' + chip(t.status) + ' <span class="muted">' + esc(t.id) + (t.members ? ', ' + esc(t.members) : '') + '</span></div>' + bar(t.pct, t.status, 1) +
      (open ? this.taskForm(s, t) + '<div class="actions danger-zone">' + (t.overdue && t.loss && t.memberIds.length ? '<button type="button" class="btn danger" data-do="addLoss" data-id="' + esc(t.id) + '">Add loss to member</button>' : '') + '<button type="button" class="btn danger" data-do="cancelTask" data-id="' + esc(t.id) + '">Cancel this task</button>' + (t.status === 'Available' ? '<button type="button" class="btn danger" data-do="deleteTask" data-id="' + esc(t.id) + '">Delete</button>' : '') + '</div>' : '<p>' + esc(t.description) + '</p>') +
      '<div><h3>Progress history</h3>' + historyList(updates) + '</div></div>';
  },

  review: function (s) {
    return head('Review work', s.pending.length ? plural(s.pending.length, 'submission') + ' waiting for your decision' : 'Nothing is waiting for you') +
      s.pending.map(function (p) {
        return '<div class="split"><section class="card wide stack"><div>' + chip('Pending Review') + '<h2 class="big">' + esc(p.title) + '</h2><p class="muted">' + esc(p.taskId) + ', submitted by ' + esc(p.member) + ' on ' + day(p.date) + '</p></div>' + facts([['Estimated', p.estimated + ' h'], ['Actually spent', p.hours + ' h'], ['Deadline', day(p.deadline)], ['Submitted', p.date.slice(0, 10) <= p.deadline ? 'On time' : 'Late']]) +
          '<div><h3>Work report</h3><p class="pre">' + esc(p.report) + '</p></div><div><h3>Deliverable</h3>' + safeLink(p.link, 'Open the finished work') + '<div class="muted small break">' + esc(p.link) + '</div></div>' + (p.comments ? '<div><h3>Comments</h3><p class="pre">' + esc(p.comments) + '</p></div>' : '') + '</section>' +
          '<section class="card"><h2>Your decision</h2><form class="stack" data-submit="reviewSubmission"><input type="hidden" name="submissionId" value="' + esc(p.id) + '">' + area('Feedback for ' + p.member, 'feedback', '', 'placeholder="Needed if you ask for changes or reject" maxlength="3000"') + '<p class="error" role="alert"></p><button class="btn" name="decision" value="Approved">Approve</button><button class="btn plain" name="decision" value="Revision Requested">Request revision</button><button class="btn danger" name="decision" value="Rejected">Reject</button></form></section></div>';
      }).join('') +
      '<section class="card"><h2>Reviewed before</h2>' + table(['Task', 'Member', 'Reviewed', 'Result', 'Feedback'], s.reviewed.map(function (p) { return [esc(p.title), esc(p.member), day(p.reviewed), esc(p.status), esc(p.feedback || '-')]; }), 'No reviews yet.') + '</section>';
  },

  team: function (s) {
    var waiting = s.requests.filter(function (r) { return r.status === 'Pending'; }), old = s.requests.filter(function (r) { return r.status !== 'Pending'; }).slice(0, 15);
    var text = { 'Deadline Extension': function (r) { return r.member + ' asks to move the deadline from ' + day(r.deadline) + ' to ' + day(r.newDeadline) + '.'; }, 'Extra Hours': function (r) { return r.member + ' has ' + Math.max(0, r.remaining) + ' h free and the task needs ' + r.hours + ' h. If you approve, it is assigned to them.'; } };
    return head('Team and requests', plural(s.members.filter(function (m) { return m.status === 'Active'; }).length, 'active account') + ', ' + plural(waiting.length, 'request') + ' waiting') +
      '<section class="card"><h2>Requests</h2>' + (waiting.length ? waiting.map(function (r) { return '<div class="row"><div class="grow"><strong>' + esc(r.type) + ': ' + esc(r.title) + '</strong><div>' + esc(text[r.type](r)) + '</div><div class="muted">Reason: ' + esc(r.reason) + '</div></div><div class="actions"><button type="button" class="btn" data-do="decide" data-id="' + esc(r.id) + '" data-value="Approved">Approve</button><button type="button" class="btn plain" data-do="decide" data-id="' + esc(r.id) + '" data-value="Declined">Decline</button></div></div>'; }).join('') : '<p class="muted">No requests waiting.</p>') +
      (old.length ? '<details><summary>Earlier requests</summary>' + table(['Request', 'Member', 'Reason', 'Result'], old.map(function (r) { return [esc(r.type) + ': ' + esc(r.title), esc(r.member), esc(r.reason), esc(r.status)]; })) + '</details>' : '') + '</section>' +
      '<section class="card"><h2>Members</h2>' + table(['Name', 'Owes', 'Email', 'Department', 'Role', 'Account', 'Next week', ''], s.members.map(function (m) { return [CEO.nameLink(m), m.role === 'CEO' ? '-' : '<span class="' + (m.stats.owed ? 'late' : '') + '">' + money(m.stats.owed) + '</span>', esc(m.email), esc(m.department), m.role === 'CEO' ? 'CEO' : 'Team member' + (m.farm ? '<div class="muted small">Partner, sees the farm</div>' : ''), esc(m.status), m.role === 'CEO' ? '-' : m.nextWeek === null ? 'Not sent' : m.nextWeek + ' h', '<button type="button" class="link" data-do="editMember" data-id="' + esc(m.id) + '" aria-label="Edit ' + esc(m.name) + '">Edit</button>']; })) + '</section>' +
      '<section class="card"><h2>Add a member</h2><p class="muted">Only emails on this list can sign in.</p>' + this.memberForm() + '</section>';
  },
  memberForm: function (m) {
    var x = m || { role: 'Member', status: 'Active' };
    return '<form class="stack" data-submit="' + (m ? 'updateMember' : 'addMember') + '">' + (m ? '<input type="hidden" name="memberId" value="' + esc(m.id) + '">' : '') + '<div class="grid tight">' + input('Full name', 'name', x.name, 'required maxlength="100"') + input('Google email', 'email', x.email, 'type="email" required') + input('Department', 'department', x.department, 'required maxlength="60"') + select('Role', 'role', [['Member', 'Team member'], ['CEO', 'CEO']], x.role) + (m ? select('Account', 'status', ['Active', 'Inactive'], x.status) : '') + '</div>' + (m && m.role === 'Member' ? '<label class="check"><input type="checkbox" name="farm"' + (m.farm ? ' checked' : '') + '>Partner: can see farm costs, sales and crop analysis (view only)</label>' : '') + '<p class="error" role="alert"></p><div class="actions"><button class="btn">' + (m ? 'Save changes' : 'Add member') + '</button></div></form>';
  },

  reports: function (s) {
    var f = this.reportFilters, r = this.report, cats = {}, deps = {};
    if (!f) { var d = new Date(s.today + 'T00:00:00Z'); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 5); f = this.reportFilters = { from: d.toISOString().slice(0, 10), to: s.today, memberId: '', department: '', category: '', priority: '', status: '' }; }
    s.tasks.forEach(function (t) { cats[t.category] = 1; }); s.members.forEach(function (m) { if (m.role === 'Member') deps[m.department] = 1; });
    return head('Reports', day(f.from, 1) + ' to ' + day(f.to, 1), r ? '<button type="button" class="btn" data-do="exportReport">Export for Excel</button>' : '') +
      '<section class="card"><form data-submit="report" class="stack"><div class="grid tight">' + input('From', 'from', f.from, 'type="date" required') + input('To', 'to', f.to, 'type="date" required') + select('Member', 'memberId', [['', 'All members']].concat(s.members.filter(function (m) { return m.role === 'Member'; }).map(function (m) { return [m.id, m.name]; })), f.memberId) + select('Department', 'department', [['', 'All departments']].concat(Object.keys(deps)), f.department) + select('Category', 'category', [['', 'All categories']].concat(Object.keys(cats)), f.category) + select('Priority', 'priority', [['', 'All priorities'], 'High', 'Medium', 'Low'], f.priority) + select('Status', 'status', [['', 'All statuses'], 'Available', 'Assigned', 'In Progress', 'Pending Review', 'Revision Required', 'Completed', 'Cancelled'], f.status) + '</div><p class="error" role="alert"></p><div class="actions"><button class="btn plain">Update report</button></div></form></section>' +
      (!r ? '<p class="loading">Loading the report</p>' :
      '<section class="stats">' + stat(r.counts.total, 'Tasks') + stat(r.counts.Completed, 'Completed') + stat(r.counts['In Progress'], 'In progress') + stat(r.counts['Pending Review'], 'Pending review') + stat(r.counts.overdue, 'Overdue', 1) + stat(r.progress.average + '%', 'Average progress') + stat(r.progress.weighted + '%', 'Weighted progress') + '</section>' +
      '<div class="halves"><section class="card"><h2>Tasks completed each week</h2>' + columns(r.weeks, function (l) { return day(l); }) + '</section><section class="card"><h2>Tasks completed each month</h2>' + columns(r.months, function (l) { return MONTHS[l.slice(5) - 1].slice(0, 3); }) + '</section></div>' +
      '<section class="card"><h2>Progress by member</h2>' + table(['Member', 'Average progress', 'Tasks', 'Completed', 'Hours spent', 'On time'], r.members.map(function (m) { return [esc(m.name), '<b>' + m.average + '%</b>' + bar(m.average), m.tasks, m.completed, m.spent + ' h', m.onTime === null ? '-' : m.onTime + '%']; }), 'No members match.') + '</section>' +
      '<p class="muted small">Includes tasks created or completed between these dates. Cancelled tasks are left out of the progress figures.</p>');
  },
  csv: function () {
    var r = this.report, rows = [['URBORR report', this.reportFilters.from + ' to ' + this.reportFilters.to], [], ['Total tasks', r.counts.total], ['Completed', r.counts.Completed], ['Overdue', r.counts.overdue], ['Average progress %', r.progress.average], ['Weighted progress %', r.progress.weighted], [], ['Member', 'Department', 'Tasks', 'Completed', 'Average progress %', 'Hours spent', 'On time %', 'Owes now (taka)']];
    r.members.forEach(function (m) { rows.push([m.name, m.department, m.tasks, m.completed, m.average, m.spent, m.onTime === null ? '' : m.onTime, m.owed]); });
    rows.push([], ['Task ID', 'Task', 'Category', 'Priority', 'Estimated hours', 'Created', 'Deadline', 'Status', 'Progress %', 'Member']);
    r.tasks.forEach(function (t) { rows.push([t.id, t.title, t.category, t.priority, t.hours, t.created, t.due, t.status, t.pct, t.members]); });
    return '\ufeff' + rows.map(function (x) { return x.map(function (v) { var c = String(v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(c)) c = "'" + c; return '"' + c.replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
  },
  activity: function (s) {
    return head('Activity', 'Alerts for you, and the last 100 changes in the system') + alertsScreen(s) + '<section class="card"><h2>History</h2>' + table(['When', 'Who', 'What', 'Task', 'Before', 'After'], s.activity.map(function (l) { return [day(l.date), esc(l.who), esc(l.action), esc(l.task || '-'), esc(l.before || '-'), esc(l.after || '-')]; })) + '</section>';
  }
};
function historyList(list) {
  return list.length ? list.map(function (u) { return '<div class="row"><div class="grow"><strong>' + u.from + '% to ' + u.to + '%</strong>' + (u.note ? '<div class="pre">' + esc(u.note) + '</div>' : '') + (u.link ? '<div>' + safeLink(u.link, 'Evidence') + '</div>' : '') + '<div class="muted small">' + day(u.date) + ', ' + esc(u.member) + '</div></div><b>' + (u.hours ? u.hours + ' h' : '') + '</b></div>'; }).join('') : '<p class="muted">No updates yet.</p>';
}
