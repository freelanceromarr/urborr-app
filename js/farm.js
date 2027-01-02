'use strict';
/* The Farm section. Its data comes from the Crop Cycles sheet, not from the team sheet. */
var FARM = {
  data: null, at: 0, error: '', f: null, crop: null, kind: 'farmCost', pendingCrop: '',
  blank: function () { return { sel: [], season: '', from: '', to: '', cat: '', share: true, price: '' }; },
  waiting: function () { return this.data && this.data.full ? this.data.costs.filter(function (c) { return c.s === 'Pending'; }) : []; },
  nav: function (s) {
    if (!s.me.farm) return [['farm-add', 'Add entry']];
    var n = [['farm', 'Crop analysis', 0, 'Analysis'], ['farm-crops', 'Crops and budgets', 0, 'Crops']];
    // Partners only look: the backend refuses their changes too.
    return s.me.role !== 'CEO' ? n : n.concat([['farm-add', 'Add entry', 0, 'Add'], ['farm-approvals', 'Approvals', this.waiting().length], ['farm-fund', 'Fund and partners', 0, 'Fund']]);
  },
  load: async function () {
    if (FARM.loading) return;
    FARM.loading = true; FARM.error = '';
    try { FARM.take((await API.call('farm')).result); }
    catch (e) { if (e.code === 'AUTH') { problem(e); return; } if (FARM.data) return; FARM.error = e.message; }
    finally { FARM.loading = false; }
    // Never redraw over a half-written form.
    if (S && screenNow.indexOf('farm') === 0 && !(screenNow === 'farm-add' && FARM.drawn) && !document.getElementById('dialog').open) render(true);
  },
  take: function (d) {
    this.data = d; this.at = Date.now();
    if (!this.f) this.f = this.blank();
    if (!d.full) return;
    // Shared farm costs: each approved one is split over the crops running on its date, by land area. Same rule as the sheet's Dashboard tab.
    var crops = d.cycles.filter(function (c) { return c.id !== 'FARM'; }), lines = [];
    d.costs.forEach(function (c) {
      if (c.s !== 'Approved') return;
      if (c.c !== 'FARM') { lines.push({ c: c.c, d: c.d, k: c.k, a: c.a }); return; }
      var on = crops.filter(function (x) { return x.start && x.start <= c.d && (x.end || d.today) >= c.d; }), all = on.reduce(function (n, x) { return n + (x.land || 1); }, 0);
      on.forEach(function (x) { lines.push({ c: x.id, d: c.d, k: c.k, a: c.a * (x.land || 1) / all, shared: true }); });
    });
    this.lines = lines;
    var ms = lines.concat(d.sales).map(function (x) { return x.d.slice(0, 7); }).filter(function (m) { return /^\d{4}-\d\d$/.test(m); }).sort();
    var m = ms[0] || d.today.slice(0, 7), last = [d.today.slice(0, 7), ms[ms.length - 1] || ''].sort()[1]; this.months = [];
    while (m <= last && this.months.length < 240) { this.months.push(m); m = m.slice(5) === '12' ? (Number(m.slice(0, 4)) + 1) + '-01' : m.slice(0, 5) + ('0' + (Number(m.slice(5)) + 1)).slice(-2); }
  },
  draw: function (s, name) {
    this.drawn = false;
    if (!this.data) return head('Farm', 'Costs, sales and crops') + (this.error ? '<section class="card stack"><p class="error">' + esc(this.error) + '</p><div class="actions"><button type="button" class="btn" data-do="farmReload">Try again</button></div></section>' : '<p class="loading">Loading the farm sheet</p>');
    this.drawn = true;
    return { farm: this.analysis, 'farm-crops': this.crops, 'farm-crop': this.one, 'farm-add': this.add, 'farm-approvals': this.approvals, 'farm-fund': this.fund }[name].call(this, s, this.data);
  },

  /* ---- Sums ---- */
  sum: function (list, key) { return list.reduce(function (n, x) { return n + (key ? x[key] : x); }, 0); },
  totals: function (c, f) {
    var T = this, inside = function (x) { var m = x.d.slice(0, 7); return x.c === c.id && (!f.from || m >= f.from) && (!f.to || m <= f.to); };
    var costs = T.lines.filter(function (x) { return inside(x) && (!f.cat || x.k === f.cat) && (f.share || !x.shared); }), sales = T.data.sales.filter(inside);
    var direct = T.sum(costs.filter(function (x) { return !x.shared; }), 'a'), cost = T.sum(costs, 'a'), sold = T.sum(sales, 'a');
    return { crop: c, costs: costs, sales: sales, direct: direct, share: cost - direct, cost: cost, sold: sold, kg: T.sum(sales, 'kg'), res: sold - cost, budget: T.sum(T.data.budgets.filter(function (b) { return b.c === c.id; }), 'a') };
  },
  list: function () { return this.data.cycles.filter(function (c) { return c.id !== 'FARM'; }); },
  title: function (c) { var same = this.list().filter(function (x) { return x.name === c.name; }).length > 1; return c.name + (same ? ' ' + c.season + ' ' + c.year : ''); },
  days: function (c) { return c.start ? Math.max(0, Math.round((new Date(c.end || this.data.today) - new Date(c.start)) / 864e5)) + ' days' : '-'; },

  analysis: function (s, d) {
    var T = this, f = T.f, all = T.list(), seasons = [];
    all.forEach(function (c) { var k = c.season + ' ' + c.year; if (seasons.indexOf(k) < 0) seasons.push(k); });
    var pool = all.filter(function (c) { return !f.season || c.season + ' ' + c.year === f.season; }), on = pool.filter(function (c) { return !f.sel.length || f.sel.indexOf(c.id) >= 0; });
    var rows = on.map(function (c) { return T.totals(c, f); }).sort(function (a, b) { return b.res - a.res; });
    var cost = T.sum(rows, 'cost'), sold = T.sum(rows, 'sold'), kg = T.sum(rows, 'kg'), res = sold - cost, lines = [].concat.apply([], rows.map(function (r) { return r.costs; })), sales = [].concat.apply([], rows.map(function (r) { return r.sales; }));
    var cats = {}, whole = !f.from && !f.to && !f.cat; lines.forEach(function (x) { var k = x.shared ? 'Share of farm costs' : x.k || 'No category'; cats[k] = (cats[k] || 0) + x.a; });
    cats = Object.keys(cats).map(function (k) { return { k: k, a: cats[k] }; }).sort(function (a, b) { return b.a - a.a; });
    var months = T.months.filter(function (m) { return (!f.from || m >= f.from) && (!f.to || m <= f.to); }).map(function (m) { var is = function (x) { return x.d.slice(0, 7) === m; }; return { m: m, c: T.sum(lines.filter(is), 'a'), i: T.sum(sales.filter(is), 'a') }; });
    var top = Math.max.apply(null, [1].concat(months.map(function (m) { return Math.max(m.c, m.i); }))), name = function (m) { return MONTHS[m.slice(5) - 1].slice(0, 3); }, opt = function (any) { return [['', any]].concat(T.months.map(function (m) { return [m, MONTHS[m.slice(5) - 1] + ' ' + m.slice(0, 4)]; })); };
    var title = on.length === 1 ? T.title(on[0]) : on.length === pool.length ? (f.season ? 'All ' + f.season + ' crops' : 'All crops') : on.map(function (c) { return T.title(c); }).join(', ');
    var first = f.from || T.months[0], end = f.to || T.months[T.months.length - 1], chip = function (id, label, yes) { return '<button type="button" class="pickchip' + (yes ? ' on' : '') + '" data-do="farmPick" data-id="' + esc(id) + '" aria-pressed="' + yes + '">' + esc(label) + '</button>'; };
    var land = rows.some(function (r) { return r.crop.land; }), avg = kg ? sold / kg : 0;
    return head('Crop analysis', 'Choose one or more crops. Every number below follows your choice.', '<button type="button" class="btn plain" data-do="farmReload">Refresh</button>') +
      '<section class="card stack" data-filters="farm"><div class="chips" role="group" aria-label="Crops">' + chip('', 'All crops', !f.sel.length) + pool.map(function (c) { return chip(c.id, T.title(c), f.sel.indexOf(c.id) >= 0); }).join('') + '</div><div class="grid tight">' +
      select('Season', 'season', [['', 'All seasons']].concat(seasons), f.season) + select('From', 'from', opt('The start'), f.from) + select('To', 'to', opt('Today'), f.to) + select('Cost category', 'cat', [['', 'All categories']].concat(d.lists.cats), f.cat) + '</div><div class="between wrap"><label class="check"><input type="checkbox" name="share"' + (f.share ? ' checked' : '') + '>Include each crop\'s share of farm costs</label><button type="button" class="btn plain" data-do="farmClear">Clear filters</button></div></section>' +
      '<section class="hero col"><div><h2 class="big">' + esc(title || 'No crops') + '</h2><small>' + name(first) + ' ' + first.slice(0, 4) + (first === end ? '' : ' to ' + name(end) + ' ' + end.slice(0, 4)) + (f.cat ? ', ' + esc(f.cat) + ' only' : '') + '</small></div><div class="figures"><div><strong class="giant' + (res < 0 || f.cat ? ' owes' : '') + '">' + (f.cat ? taka(cost) : taka(res, 1)) + '</strong><div>' + (f.cat ? 'spent on ' + esc(f.cat) : res >= 0 ? 'profit' : 'loss so far') + '</div></div>' + [[taka(cost), 'cost'], [taka(sold), 'sold'], [kilo(kg), 'harvest sold'], [kg ? taka(avg) : '-', 'average price per kg'], [!f.cat && cost ? Math.round(res / cost * 100) + '%' : '-', 'return on cost']].map(function (x) { return '<div><b class="fig">' + x[0] + '</b><small>' + x[1] + '</small></div>'; }).join('') + '</div></section>' +
      '<div class="split"><section class="card wide"><div class="between wrap"><h2>Cost and sales by month</h2><p class="legend flat"><span class="k-cost"><i></i>Cost</span><span class="k-sale"><i></i>Sales</span></p></div><div class="scroll" tabindex="0" role="region" aria-label="Cost and sales by month"><div class="months">' + months.map(function (m) { return '<div><div class="pair"><i class="k-cost" style="height:' + Math.round(m.c / top * 150) + 'px"></i><i class="k-sale" style="height:' + Math.round(m.i / top * 150) + 'px"></i></div><b>' + name(m.m) + '</b><span>' + taka(m.c) + '</span><span class="ok-text">' + taka(m.i) + '</span></div>'; }).join('') + '</div></div></section>' +
      '<section class="card"><h2>What this tells you</h2>' + T.findings(rows, cats, { cost: cost, sold: sold, kg: kg, avg: avg, whole: whole }).map(function (t) { return '<p class="find">' + esc(t) + '</p>'; }).join('') + '</section></div>' +
      '<section class="card"><h2>Cost by category</h2>' + (cats.length ? '<div class="lines four">' + cats.map(function (c) { return '<div><span>' + esc(c.k) + '</span><div class="thin"><i style="width:' + Math.max(1, Math.round(c.a / cats[0].a * 100)) + '%"></i></div><b>' + taka(c.a) + '</b><em>' + Math.round(c.a / cost * 100) + '%</em></div>'; }).join('') + '</div>' : '<p class="muted">No costs match these filters.</p>') + '</section>' +
      T.breakEven(s, rows.map(function (r) { return r.crop; })) +
      '<section class="card"><h2>Compare crops</h2>' + table(['Crop', 'Cost', 'Sold', 'Profit or loss', 'Harvest', 'Cost per kg', 'Price per kg', 'Break-even price', 'Budget used'].concat(land ? ['Profit per decimal'] : []), rows.map(function (r) {
        return ['<button type="button" class="link" data-do="farmOpen" data-id="' + esc(r.crop.id) + '">' + esc(T.title(r.crop)) + '</button>', taka(r.cost), taka(r.sold), f.cat ? '-' : result(r.res), r.kg ? kilo(r.kg) : '-', r.kg && !f.cat ? taka(r.cost / r.kg) : '-', r.kg ? taka(r.sold / r.kg) : '-', r.crop.harvest ? rate(T.plan(r.crop).price) : '-', r.budget && whole ? Math.round(r.direct / r.budget * 100) + '%' : '-'].concat(land ? [r.crop.land && !f.cat ? result(r.res / r.crop.land) : '-'] : []);
      }), 'No crops match these filters.') + '</section>';
  },
  /* Break-even price = everything the crop is expected to cost / everything it is expected to give.
     Expected cost: the budget, or the money already spent if that is more, plus its share of farm costs so far. */
  plan: function (c) {
    var t = this.totals(c, this.blank()), cost = Math.max(t.direct, t.budget) + t.share, left = c.harvest - t.kg;
    return { crop: c, kg: c.harvest, cost: cost, budget: t.budget, over: t.direct > t.budget, soldKg: t.kg, sold: t.sold, left: left, price: c.harvest ? cost / c.harvest : 0, rest: left > 0 ? Math.max(0, (cost - t.sold) / left) : 0 };
  },
  setHarvest: function (s, c) { return s.me.role === 'CEO' ? '<button type="button" class="btn' + (c.harvest ? ' plain' : '') + '" data-do="farmSetHarvest" data-id="' + esc(c.id) + '">' + (c.harvest ? 'Change projected harvest' : 'Set projected harvest') + '</button>' : ''; },
  breakEven: function (s, crops) {
    var T = this, why = 'Expected cost divided by projected harvest. Expected cost is the budget, or what is already spent if that is more, plus the share of farm costs so far. It always covers the whole crop, so the month and category filters do not change it.';
    if (!crops.length) return '';
    if (crops.length > 1) return '<section class="card"><h2>Break-even price</h2>' + table(['Crop', 'Price per kg', 'Projected harvest', 'Expected cost', 'Needed for the kg left'], crops.map(function (c) { var p = T.plan(c); return ['<button type="button" class="link" data-do="farmAnalyse" data-id="' + esc(c.id) + '">' + esc(T.title(c)) + '</button>', p.kg ? '<b>' + rate(p.price) + '</b>' : '-', p.kg ? kilo(p.kg) : s.me.role === 'CEO' ? '<button type="button" class="link" data-do="farmSetHarvest" data-id="' + esc(c.id) + '" aria-label="Set projected harvest for ' + esc(T.title(c)) + '">Set</button>' : 'Not set', taka(p.cost), !p.kg || !p.soldKg ? '-' : p.left > 0 ? (p.rest ? rate(p.rest) : 'Costs covered') : 'All sold']; })) + '<p class="muted small gap">' + why + '</p></section>';
    var p = T.plan(crops[0]);
    if (!p.kg) return '<section class="card stack"><h2>Break-even price</h2><p>Set how many kg you expect from ' + esc(T.title(p.crop)) + ' in total. The price you must sell at is then worked out from its expected cost of ' + taka(p.cost) + '.</p><div class="actions">' + T.setHarvest(s, p.crop) + '</div></section>';
    return '<section class="card stack"><h2>Break-even price</h2><div><strong class="giant dark">' + rate(p.price) + '</strong><div>per kg, if you harvest ' + kilo(p.kg) + ' in total</div></div>' +
      facts([['Expected cost', taka(p.cost)], ['Based on', !p.budget ? 'Money spent so far' : p.over ? 'Money spent, already over budget' : 'Budget'], ['Projected harvest', kilo(p.kg)], ['Sold so far', p.soldKg ? kilo(p.soldKg) + ' for ' + taka(p.sold) : 'Nothing yet']]) +
      (p.soldKg ? '<p class="big-line">' + (p.left <= 0 ? 'You have sold more than the projected harvest. Raise the projection if more is coming.' : p.rest ? 'The ' + kilo(p.left) + ' still to sell must bring at least ' + rate(p.rest) + ' per kg.' : 'Costs are already covered. Everything you still sell is profit.') + '</p>' : '') +
      (p.budget ? '' : '<p class="note">This crop has no budget, so only money already spent is counted. The real break-even price will be higher if more costs come.</p>') +
      (p.left > 0 ? '<div class="grid">' + input('If you sell the rest at this price per kg, in taka', 'price', T.f.price === '' ? Math.ceil(p.rest || p.price) : T.f.price, 'type="number" min="0" step="any" data-crop="' + esc(p.crop.id) + '"') + '</div><p class="big-line" id="even" role="status">' + T.outcome(p, T.f.price === '' ? Math.ceil(p.rest || p.price) : Number(T.f.price)) + '</p>' : '') +
      '<div class="actions">' + T.setHarvest(s, p.crop) + '</div><p class="muted small">' + why + '</p></section>';
  },
  outcome: function (p, price) { var end = p.sold + p.left * price - p.cost; return 'The crop ends with ' + (Math.round(end) < 0 ? 'a loss of ' : 'a profit of ') + taka(Math.abs(end)) + '.'; },
  findings: function (rows, cats, x) {
    var T = this, f = T.f, out = [], best = rows[0], worst = rows[rows.length - 1], ids = rows.map(function (r) { return r.crop.id; }), has = function (c) { return ids.indexOf(c.c) >= 0; };
    if (!rows.length) return ['Choose a crop to see its figures.'];
    if (cats[0] && !f.cat) out.push(cats[0].k + ' is the biggest cost: ' + taka(cats[0].a) + ', ' + Math.round(cats[0].a / x.cost * 100) + '% of the total.');
    if (rows.length === 1 && x.kg && x.whole) out.push('Each kg cost ' + taka(x.cost / x.kg) + ' and sold for ' + taka(x.avg) + '.');
    if (rows.length === 1 && !x.kg) out.push('Nothing was sold in this time.');
    if (rows.length > 1 && !f.cat) out.push((best.res > 0 ? T.title(best.crop) + ' earned the most, ' + taka(best.res) + '. ' : 'None of these crops is in profit yet. ') + (worst.res < 0 ? T.title(worst.crop) + ' is furthest behind, ' + taka(worst.res) + '.' : ''));
    if (x.whole) rows.forEach(function (r) { var late = r.budget ? T.budget(r.crop).filter(function (b) { return b.b && b.a > b.b; }) : []; if (late.length) out.push(T.title(r.crop) + ' is over budget on ' + late.map(function (b) { return b.k + ' (' + taka(b.a - b.b) + ' over)'; }).join(', ') + '.'); });
    var unpaid = T.sum(T.data.sales.filter(function (s) { return has(s) && s.p && s.p !== 'Paid'; }), 'a'); if (unpaid) out.push('Sales worth ' + taka(unpaid) + ' are not fully paid by the buyer.');
    var wait = T.sum(T.waiting().filter(has), 'a'); if (wait) out.push(taka(wait) + ' is waiting for approval and is not counted here.');
    var none = rows.filter(function (r) { return !r.budget; }).length; if (none) out.push(rows.length === 1 ? 'No budget is set for this crop.' : none + ' of ' + rows.length + ' crops have no budget.');
    return out;
  },
  budget: function (c) {
    var by = {}, T = this, put = function (k) { return by[k] || (by[k] = { k: k, b: 0, a: 0 }); };
    T.data.budgets.forEach(function (b) { if (b.c === c.id) put(b.k).b += b.a; });
    T.lines.forEach(function (x) { if (x.c === c.id && !x.shared) put(x.k || 'No category').a += x.a; });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.b - a.b || b.a - a.a; });
  },

  crops: function (s, d) {
    var T = this, full = T.blank(), groups = {}, boss = s.me.role === 'CEO';
    T.list().forEach(function (c) { var k = c.season + ' ' + c.year; (groups[k] = groups[k] || []).push(T.totals(c, full)); });
    return head('Crops and budgets', plural(T.list().filter(function (c) { return c.status !== 'Closed'; }).length, 'crop') + ' running. Cost includes each crop\'s share of the farm costs.', boss ? '<button type="button" class="btn" data-do="farmNewCrop">Start new crop</button>' : '') +
      Object.keys(groups).map(function (g) {
        return '<section class="card"><h2>' + esc(g) + '</h2>' + table(['Crop', 'Stage', 'Running', 'Cost', 'Sold', 'Harvest', 'Profit or loss', 'Budget used'], groups[g].map(function (r) {
          var p = r.budget ? Math.round(r.direct / r.budget * 100) : 0;
          return ['<button type="button" class="link" data-do="farmOpen" data-id="' + esc(r.crop.id) + '">' + esc(r.crop.name) + '</button><div class="muted small">' + esc(r.crop.id) + '</div>', stage(r.crop.status), T.days(r.crop), taka(r.cost), taka(r.sold), r.kg ? kilo(r.kg) : '-', result(r.res), r.budget ? '<b>' + p + '%</b> of ' + taka(r.budget) + meter(p) : '<span class="muted">No budget set</span>'];
        })) + '</section>';
      }).join('') + (boss && d.url ? '<section class="card"><h2>Budgets, land area and closing a crop</h2><p>Change these in the farm sheet. The app shows them the next time it loads.</p><p>' + safeLink(d.url, 'Open the farm sheet') + '</p></section>' : '');
  },
  one: function (s, d) {
    var T = this, c = T.data.cycles.filter(function (x) { return x.id === T.crop; })[0];
    if (!c) return T.crops(s, d);
    var r = T.totals(c, T.blank()), boss = s.me.role === 'CEO', latest = d.costs.filter(function (x) { return x.c === c.id; }).sort(function (a, b) { return a.d < b.d ? 1 : -1; }).slice(0, 8), sales = r.sales.slice().sort(function (a, b) { return a.d < b.d ? 1 : -1; }).slice(0, 8);
    var tasks = s.tasks.filter(function (t) { return String(t.category).toLowerCase() === c.name.toLowerCase() && t.status !== 'Cancelled'; });
    return head(T.title(c), c.id + ', ' + c.season + ' ' + c.year + (c.start ? '. Started ' + day(c.start) + ', ' + T.days(c) + (c.end ? ' in total' : ' ago') : ''), '<div class="actions"><button type="button" class="btn plain" data-do="farmAnalyse" data-id="' + esc(c.id) + '">Analyse</button>' + (boss ? '<a class="btn" href="#farm-add">Add entry</a>' : '') + '</div>') +
      '<section class="stats">' + stat(c.status || '-', 'Stage') + stat(taka(r.direct), 'Spent on this crop') + stat(taka(r.share), 'Share of farm costs') + stat(taka(r.sold), 'Sold') + stat(taka(r.res, 1), r.res >= 0 ? 'Profit' : 'Loss so far', r.res < 0) + stat(r.budget ? Math.round(r.direct / r.budget * 100) + '%' : '-', 'Budget used') + '</section>' + T.breakEven(s, [c]) +
      '<div class="split"><section class="card wide"><h2>Budget by category</h2>' + table(['Category', 'Budget', 'Spent', 'Left', 'Used'], T.budget(c).map(function (b) { var p = b.b ? Math.round(b.a / b.b * 100) : 0; return [esc(b.k), b.b ? taka(b.b) : '-', taka(b.a), !b.b ? '-' : b.a > b.b ? '<span class="late">' + taka(b.a - b.b) + ' over</span>' : taka(b.b - b.a), b.b ? '<b>' + p + '%</b>' + meter(p) : 'No budget']; }), 'No costs or budget yet.') + '</section>' +
      '<div class="stack"><section class="card"><h2>Work on this crop</h2>' + (tasks.length ? tasks.slice(0, 6).map(function (t) { return '<div class="work"><div class="between"><strong>' + esc(t.title) + '</strong>' + chip(t.status) + '</div><div class="pct">' + bar(t.pct, t.status) + '<b>' + t.pct + '%</b></div></div>'; }).join('') : '<p class="muted">No tasks use the category ' + esc(c.name) + ' yet.</p>') + (boss ? '<p class="gap"><button type="button" class="btn plain" data-do="farmTask" data-name="' + esc(c.name) + '">Create task for ' + esc(c.name) + '</button></p>' : '') + '</section>' +
      '<section class="card"><h2>Latest sales</h2>' + (sales.length ? sales.map(function (x) { return '<div class="row"><div><strong>' + esc(x.b) + '</strong><div class="muted small">' + day(x.d) + ', ' + kilo(x.kg) + (x.p && x.p !== 'Paid' ? ', ' + esc(x.p) : '') + '</div></div><b>' + taka(x.a) + '</b></div>'; }).join('') : '<p class="muted">Nothing sold yet.</p>') + '</section></div></div>' +
      '<section class="card"><h2>Latest costs</h2>' + latest.map(T.costRow).join('') + (latest.length ? '' : '<p class="muted">No costs yet.</p>') + '</section>';
  },
  costRow: function (c) { return '<div class="row"><div class="grow"><strong>' + esc(c.k) + '</strong><div class="muted small">' + day(c.d) + (c.i && c.i !== c.k ? ', ' + esc(c.i) : '') + '</div></div>' + (c.s === 'Approved' ? '' : '<span class="chip ' + (c.s === 'Pending' ? 's-pending-review' : 's-revision-required') + '">' + esc(c.s === 'Pending' ? 'Waiting for approval' : c.s) + '</span>') + '<b>' + taka(c.a) + '</b></div>'; },

  add: function (s, d) {
    var k = this.kind, l = d.lists, boss = s.me.role === 'CEO', crops = [['', 'Choose']].concat(l.labels.map(function (x) { var p = x.split('|'); return [x, (p[1] || p[0]).trim()]; })), any = function (list) { return [['', 'Choose']].concat(list); };
    if (k === 'farmInvest' && !boss) k = this.kind = 'farmCost';
    var when = input('Date', 'date', d.today, 'type="date" required max="' + d.today + '"'), notes = input('Notes (optional)', 'notes', '', 'maxlength="500"'), method = function () { return select('Payment method', 'method', l.methods, 'Cash', 'required'); };
    var body = k === 'farmCost' ? when + select('Crop', 'cycle', crops, '', 'required') + select('Category', 'cat', any(l.cats), '', 'required') + input('Amount in taka', 'amount', '', 'type="number" min="1" step="any" required placeholder="500"') + input('What was it for?', 'item', '', 'required maxlength="200" placeholder="Soil loosening, 2 people"') + select('Paid by', 'by', l.paidBy, 'Farm cash', 'required') + method() + notes :
      k === 'farmSale' ? when + select('Crop', 'cycle', crops.filter(function (x) { return x[0].indexOf('FARM') !== 0; }), '', 'required') + select('Buyer', 'buyer', any(l.buyers), '', 'required') + input('Kg sold', 'kg', '', 'type="number" min="0.01" step="any" required placeholder="20"') + input('Total received or due, in taka', 'amount', '', 'type="number" min="1" step="any" required placeholder="1000"') + select('Payment', 'paid', l.paid, 'Paid', 'required') + notes :
      when + select('Partner', 'who', any(l.partners), '', 'required') + input('Amount in taka', 'amount', '', 'type="number" min="1" step="any" required placeholder="5000"') + method() + notes;
    var mine = d.full ? [] : d.costs.map(function (c) { return { d: c.d, t: c.k + ': ' + c.i, c: c.c, a: c.a, s: c.s === 'Pending' ? 'Waiting for approval' : c.s, w: c.w }; }).concat(d.sales.map(function (x) { return { d: x.d, t: 'Sale to ' + x.b, c: x.c, a: x.a, s: 'Saved' }; })).sort(function (a, b) { return a.d < b.d ? 1 : -1; });
    var name = function (id) { var c = d.cycles.filter(function (x) { return x.id === id; })[0]; return c ? c.name : id; };
    return head('Add entry', 'Saved straight to the farm sheet') + '<section class="card stack"><div class="tabs" role="group" aria-label="Kind of entry">' + [['farmCost', 'Cost'], ['farmSale', 'Sale']].concat(boss ? [['farmInvest', 'Investment']] : []).map(function (t) { return '<button type="button" class="pickchip' + (t[0] === k ? ' on' : '') + '" data-do="farmKind" data-id="' + t[0] + '" aria-pressed="' + (t[0] === k) + '">' + t[1] + '</button>'; }).join('') + '</div><form class="stack" data-submit="' + k + '"><div class="grid">' + body + '</div>' + (k === 'farmSale' ? '<p class="muted" id="perkg">The price per kg is worked out for you.</p>' : k === 'farmCost' ? '<p class="muted">' + (boss ? 'Costs you add are approved straight away.' : 'The CEO approves each cost before it counts.') + '</p>' : '') + '<p class="error" role="alert"></p><div class="actions"><button class="btn">Save ' + { farmCost: 'cost', farmSale: 'sale', farmInvest: 'investment' }[k] + '</button></div></form></section>' +
      (d.full ? '' : '<section class="card"><h2>Your entries</h2>' + table(['Entry', 'Crop', 'Date', 'Amount', 'Status'], mine.map(function (m) { return [esc(m.t), esc(name(m.c)), day(m.d), taka(m.a), esc(m.s) + (m.w ? '<div class="muted small">' + esc(m.w) + '</div>' : '')]; }), 'Entries you add in the app show here.') + '</section>');
  },

  twin: function (c) {
    return this.data.costs.some(function (x) {
      if (x.row === c.row || x.s === 'Rejected' || x.c !== c.c || x.k !== c.k) return false;
      var gap = Math.abs(new Date(x.d) - new Date(c.d)) / 864e5, diff = Math.abs(x.a - c.a) / c.a;
      return (diff === 0 && gap <= 3) || (x.s === 'Pending' && c.a >= 1000 && diff <= 0.1 && gap <= 14);
    });
  },
  approvals: function (s, d) {
    var T = this, all = T.waiting(), list = all.filter(function (c) { return !T.pendingCrop || c.c === T.pendingCrop; }), name = function (id) { var c = d.cycles.filter(function (x) { return x.id === id; })[0]; return id === 'FARM' ? 'Farm costs' : c ? T.title(c) : id; }, ids = all.map(function (c) { return c.c; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    return head('Approvals', 'Costs count in the totals only after you approve them') + '<section class="stats">' + stat(list.length, 'Entries waiting') + stat(taka(T.sum(list, 'a')), 'Waiting in total') + stat(taka(T.cash() - T.sum(all, 'a')), 'Farm fund if you approve all') + '</section>' +
      (all.length ? '<div class="pick" data-filters="farm-approvals">' + select('Crop', 'crop', [['', 'All crops']].concat(ids.map(function (i) { return [i, name(i)]; })), T.pendingCrop) + '</div>' : '') +
      '<section class="card">' + list.slice().sort(function (a, b) { return a.d < b.d ? 1 : -1; }).map(function (c) {
        return '<div class="row"><div class="grow"><strong>' + esc(name(c.c)) + ': ' + esc(c.k) + '</strong><div>' + esc(c.i) + '</div><div class="muted small">' + day(c.d) + (c.by ? ', paid by ' + esc(c.by) : '') + (c.n ? '. ' + esc(c.n) : '') + '</div>' + (T.twin(c) ? '<span class="chip s-revision-required">Check: a similar cost is already in the sheet</span>' : '') + '</div><b class="fig">' + taka(c.a) + '</b><div class="actions"><button type="button" class="btn" data-do="farmApprove" data-row="' + c.row + '">Approve</button><button type="button" class="btn plain" data-do="farmReject" data-row="' + c.row + '">Reject</button></div></div>';
      }).join('') + (list.length ? '' : '<p class="muted">Nothing is waiting for you.</p>') + '</section>';
  },

  cash: function () { var d = this.data; return this.sum(d.invest, 'a') + this.sum(d.sales, 'a') - this.sum(d.costs.filter(function (c) { return c.s === 'Approved'; }), 'a'); },
  fund: function (s, d) {
    var T = this, by = {}, put = T.sum(d.invest, 'a'), sold = T.sum(d.sales, 'a'), spent = T.sum(d.costs.filter(function (c) { return c.s === 'Approved'; }), 'a');
    d.invest.forEach(function (i) { by[i.who] = (by[i.who] || 0) + i.a; });
    return head('Fund and partners', 'Money in the farm, and who put it in', s.me.role === 'CEO' ? '<button type="button" class="btn" data-do="farmAddInvest">Add investment</button>' : '') +
      '<section class="hero figures"><div><strong class="giant' + (T.cash() < 0 ? ' owes' : '') + '">' + taka(T.cash()) + '</strong><div>left in the farm fund</div></div>' + [[put, 'partners put in'], [sold, 'plus sold'], [spent, 'minus spent and approved']].map(function (x) { return '<div><b class="fig">' + taka(x[0]) + '</b><small>' + x[1] + '</small></div>'; }).join('') + '</section>' +
      '<section class="card"><h2>Partners</h2><div class="lines four">' + Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).map(function (w) { var p = by[w] / put * 100; return '<div><span>' + esc(w) + '</span>' + bar(p.toFixed(1), 'In Progress') + '<b>' + taka(by[w]) + '</b><em>' + p.toFixed(1) + '%</em></div>'; }).join('') + '</div><p class="muted small gap">This shows cash put in only. It is not an ownership split.</p></section>' +
      '<section class="card"><h2>Every investment</h2>' + table(['Date', 'Partner', 'Amount', 'Method', 'For', 'Notes'], d.invest.slice().sort(function (a, b) { return a.d < b.d ? 1 : -1; }).map(function (i) { return [day(i.d, 1), esc(i.who), taka(i.a), esc(i.m), esc(i.f), esc(i.n || '-')]; }), 'No investments yet.') + '</section>';
  },
  cropForm: function (d) {
    return '<form class="stack" data-submit="farmCrop"><div class="grid tight">' + select('Crop', 'crop', d.lists.crops.filter(function (c) { return c !== 'Farm overhead'; }), '') + select('Season', 'season', d.lists.seasons, 'Winter') + input('Year', 'year', d.today.slice(0, 4), 'type="number" min="2020" max="2100" required') + input('Start date', 'start', d.today, 'type="date" required') + select('Stage', 'status', ['Growing', 'Planning'], 'Growing') + input('Land area in decimals (optional)', 'land', '', 'type="number" min="0.01" step="any"') + '</div><p class="muted">This adds a row to the Cycles tab. Shared farm costs are split with this crop from its start date.</p><p class="error" role="alert"></p><div class="actions"><button class="btn">Start crop</button></div></form>';
  }
};
function taka(n, plus) { var r = Math.round(n); return (r < 0 ? '\u2212' : plus && r > 0 ? '+' : '') + '\u09F3' + Math.abs(r).toLocaleString('en-US'); }
/* Prices per kg keep one decimal and round up, so the shown price never falls short of the cost. */
function rate(n) { return '\u09F3' + (Math.ceil(n * 10 - 1e-9) / 10).toLocaleString('en-US'); }
function kilo(n) { return (Math.round(n * 10) / 10).toLocaleString('en-US') + ' kg'; }
function result(n) { return '<b class="' + (Math.round(n) < 0 ? 'late' : 'ok-text') + '">' + taka(n, 1) + '</b>'; }
function stage(s) { return '<span class="chip ' + ({ Growing: 's-in-progress', Harvesting: 's-pending-review', Closed: 's-completed' }[s] || '') + '">' + esc(s || 'Not set') + '</span>'; }
function meter(p) { return '<div class="bar ' + (p > 100 ? 'm-over' : p >= 80 ? 's-revision-required' : 's-in-progress') + '" role="img" aria-label="' + p + ' percent of budget"><i style="width:' + Math.min(100, p) + '%"></i></div>'; }

/* ---- Clicks ---- */
var FARM_DO = {
  farmReload: function (b) { b.disabled = true; b.textContent = 'Loading'; FARM.load().then(function () { if (b.isConnected) render(true); }); },
  farmPick: function (b) {
    var f = FARM.f, id = b.dataset.id, i = f.sel.indexOf(id);
    if (!id) f.sel = []; else if (i < 0) f.sel.push(id); else f.sel.splice(i, 1);
    f.price = ''; render(true);
    var again = document.querySelector('[data-do=farmPick][data-id="' + id + '"]'); if (again) again.focus();
  },
  farmClear: function () { FARM.f = FARM.blank(); render(true); },
  farmOpen: function (b) { FARM.crop = b.dataset.id; location.hash = 'farm-crop'; },
  farmAnalyse: function (b) { FARM.f = FARM.blank(); FARM.f.sel = [b.dataset.id]; location.hash = 'farm'; },
  farmKind: function (b) { FARM.kind = b.dataset.id; render(true); },
  farmAddInvest: function () { FARM.kind = 'farmInvest'; location.hash = 'farm-add'; },
  farmTask: function (b) { CEO.form = true; CEO.draft = b.dataset.name; location.hash = 'tasks'; },
  farmSetHarvest: function (b) { var c = FARM.data.cycles.filter(function (x) { return x.id === b.dataset.id; })[0], p = FARM.plan(c); openDialog('Projected harvest: ' + FARM.title(c), '<form class="stack" data-submit="farmHarvest"><input type="hidden" name="id" value="' + esc(c.id) + '">' + input('Total kg you expect from this crop', 'kg', c.harvest || '', 'type="number" min="1" step="any" required placeholder="600"') + '<p class="muted">Count the whole crop, including the ' + kilo(p.soldKg) + ' already sold.</p><p class="error" role="alert"></p><div class="actions"><button class="btn">Save harvest</button></div></form>'); },
  farmNewCrop: function () { openDialog('Start new crop', FARM.cropForm(FARM.data)); },
  farmApprove: function (b) { save('farmDecide', FARM.entry(b.dataset.row, 'Approved'), null, b); },
  farmReject: function (b) { var c = FARM.entry(b.dataset.row, 'Rejected'); openDialog('Reject this cost', '<form class="stack" data-submit="farmDecide">' + Object.keys(c).map(function (k) { return '<input type="hidden" name="' + k + '" value="' + esc(c[k]) + '">'; }).join('') + '<p><b>' + taka(c.a) + '</b> for ' + esc(c.i) + ' will not count in any total. The row stays in the sheet.</p>' + area('Reason', 'why', '', 'required maxlength="500"') + '<p class="error" role="alert"></p><div class="actions"><button class="btn danger">Reject cost</button></div></form>'); }
};
FARM.entry = function (row, decision) { var c = FARM.data.costs.filter(function (x) { return x.row === Number(row); })[0]; return { row: c.row, c: c.c, d: c.d, a: c.a, i: c.i, decision: decision }; };
document.addEventListener('input', function (e) {
  if (e.target.name === 'price' && e.target.dataset.crop) { FARM.f.price = e.target.value; document.getElementById('even').textContent = FARM.outcome(FARM.plan(FARM.data.cycles.filter(function (c) { return c.id === e.target.dataset.crop; })[0]), Number(e.target.value)); }
  var form = e.target.form;
  if (form && form.dataset.submit === 'farmSale' && /^(kg|amount)$/.test(e.target.name)) { var kg = Number(form.elements.kg.value), a = Number(form.elements.amount.value); document.getElementById('perkg').textContent = kg > 0 && a > 0 ? 'That is ' + taka(a / kg) + ' per kg.' : 'The price per kg is worked out for you.'; }
});
