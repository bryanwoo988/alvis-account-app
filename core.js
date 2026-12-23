/* Alvis Account: pure calculations. No DOM here, so it can be tested with node. */
(function (root) {
  'use strict';

  var num = function (v) { var n = Number(v); return isFinite(n) ? n : 0; };
  var r2 = function (v) { return Math.round((num(v) + Number.EPSILON) * 100) / 100; };
  var pad = function (n) { return String(n).padStart(2, '0'); };

  function todayISO(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function parseISO(s) {
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var p = s.split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    return (d.getMonth() === p[1] - 1 && d.getDate() === p[2]) ? d : null;
  }
  function addDays(s, n) {
    var d = parseISO(s); if (!d) return '';
    d.setDate(d.getDate() + num(n));
    return todayISO(d);
  }
  function addMonths(s, n) {
    var d = parseISO(s); if (!d) return '';
    var day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + num(n));
    var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return todayISO(d);
  }
  /* days from a to b; positive when b is later */
  /* days since 1970 for a date, kept once worked out: the sums ask for the same few hundred dates thousands of times */
  var DAYN = {};
  function dayNo(s) {
    if (typeof s !== 'string') return null;
    if (s in DAYN) return DAYN[s];
    var d = parseISO(s);
    return (DAYN[s] = d ? Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) : null);
  }
  function daysBetween(a, b) {
    var x = dayNo(a), y = dayNo(b);
    return x === null || y === null ? null : y - x;
  }
  function parseMoney(s) {
    if (typeof s === 'number') return isFinite(s) ? r2(s) : NaN;
    var t = String(s == null ? '' : s).replace(/[,\s]/g, '').replace(/^[A-Za-z$]+/, '');
    if (t === '' || !/^-?\d*\.?\d*$/.test(t) || t === '-' || t === '.') return NaN;
    return r2(parseFloat(t));
  }
  function fmtNum(n) {
    n = r2(n);
    var neg = n < 0; n = Math.abs(n);
    var s = n.toFixed(2).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s.join('.');
  }
  function newId(prefix) {
    return (prefix || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* The kinds of claim (Bryan, 23 Dec: the first is usually a deposit, then each claims the work done, and the last often
     has a problem). Made like the cost categories: the four built in always exist, a company may rename them, add its own
     (which work like a progress claim) and switch them off. A claim saved before kinds existed is a progress claim. */
  var CK_KEYS = ['dep', 'prog', 'final', 'vo'];
  function claimKindList(settings) {
    var raw = settings && Array.isArray(settings.claimKinds) ? settings.claimKinds : [], seen = {}, out = [];
    raw.forEach(function (c) {
      if (!c || typeof c.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(c.id) || seen[c.id]) return;
      var built = CK_KEYS.indexOf(c.id) >= 0, name = typeof c.name === 'string' ? c.name.trim().slice(0, 40) : '';
      if (!built && !name) return;
      seen[c.id] = 1; out.push({ id: c.id, name: name, off: c.off === true, built: built });
    });
    CK_KEYS.forEach(function (k) { if (!seen[k]) out.push({ id: k, name: '', off: false, built: true }); });
    return out;
  }
  function claimKind(d) { return d && typeof d.kind === 'string' && d.kind ? d.kind : 'prog'; }
  /* the work a claim is for: a deposit is for none; a claim from before kinds, or with no figure of its own, is its amount */
  function claimWork(d) { if (claimKind(d) === 'dep') return 0; var w = d && d.work; return w !== undefined && w !== null && w !== '' && isFinite(Number(w)) ? num(w) : num(d && d.amount); }
  /* does this kind of claim hold retention on this project: all do but the deposit, unless the project says otherwise */
  function holdsRet(project, kind) { var l = project && Array.isArray(project.noRet) ? project.noRet : ['dep']; return l.indexOf(kind) < 0; }
  /* how a project takes its deposit back: 'next' (from the claims after it, the default) or 'last' (on the final claim) */
  function depMode(project) { return project && project.depMode === 'last' ? 'last' : 'next'; }
  /* a problem on a claim (a complaint): money held up that is not chased as late. Once settled, what the client deducted. */
  function claimHeld(d) { return d && !d.settled ? Math.max(0, num(d.held)) : 0; }
  function claimDeduct(d) { return d && d.settled ? Math.max(0, num(d.deduct)) : 0; }

  /* Cost categories. Older records stored a Chinese label, so those are mapped to the keys. */
  var CAT_KEYS = ['material', 'machine', 'wages', 'subcon', 'other'];
  var OLD_CATS = { '材料': 'material', '人工': 'wages', '分包': 'subcon', '机械和工具': 'machine', '运输': 'other', '办公室': 'other', '其他': 'other' };
  /* A company's own list of cost categories (settings.cats), in the order it shows them: [{ id, name, off }].
     The five built in always exist: they keep their ids, and may carry a name of the company's own (name: '' = the
     app's word for it, in the language in use). One the company added has an id of its own and its name as typed.
     off: not offered for new entries any more; what was recorded under it stays under it and still counts.
     No list in the settings = the five built in, as before. */
  function catList(settings) {
    var raw = settings && Array.isArray(settings.cats) ? settings.cats : [], seen = {}, out = [];
    raw.forEach(function (c) {
      if (!c || typeof c.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(c.id) || seen[c.id]) return;
      var built = CAT_KEYS.indexOf(c.id) >= 0, name = typeof c.name === 'string' ? c.name.trim().slice(0, 40) : '';
      if (!built && !name) return;
      seen[c.id] = 1; out.push({ id: c.id, name: name, off: c.off === true, built: built });
    });
    CAT_KEYS.forEach(function (k) { if (!seen[k]) out.push({ id: k, name: '', off: false, built: true }); });
    return out;
  }
  /* the kinds of supplier / contractor: the company's own list, made the same way as its cost categories */
  var KIND_KEYS = ['supplier', 'contractor', 'other'];
  function kindList(settings) {
    var raw = settings && Array.isArray(settings.kinds) ? settings.kinds : [], seen = {}, out = [];
    raw.forEach(function (c) {
      if (!c || typeof c.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(c.id) || seen[c.id]) return;
      var built = KIND_KEYS.indexOf(c.id) >= 0, name = typeof c.name === 'string' ? c.name.trim().slice(0, 40) : '';
      if (!built && !name) return;
      seen[c.id] = 1; out.push({ id: c.id, name: name, off: c.off === true, built: built });
    });
    KIND_KEYS.forEach(function (k) { if (!seen[k]) out.push({ id: k, name: '', off: false, built: true }); });
    return out;
  }
  /* ids: the ids of the company's own list, when there is one (an id that is not in it falls back as before) */
  function catKey(v, partyKind, ids) {
    if (ids && ids.indexOf(v) >= 0) return v;
    if (CAT_KEYS.indexOf(v) >= 0) return v;
    if (OLD_CATS[v]) return OLD_CATS[v];
    return partyKind === 'contractor' ? 'subcon' : (partyKind === 'supplier' ? 'material' : 'other');
  }

  /* How much retention to hold from a new claim.
     pct of the claim, but total held never goes above cap% of the contract sum. */
  function suggestRetention(project, amount, heldSoFar) {
    var pct = num(project && project.retPct);
    amount = num(amount);
    if (pct <= 0 || amount <= 0) return 0;
    var r = amount * pct / 100;
    var capPct = num(project.retCapPct), contract = num(project.contract);
    if (capPct > 0 && contract > 0) {
      var room = Math.max(0, contract * capPct / 100 - num(heldSoFar));
      r = Math.min(r, room);
    }
    return r2(r);
  }

  /* How much of the held retention is released on the completion date, in % (the rest when the defects period ends).
     relPct: 0 to 100, typed by the owner. Projects from before it only know halfAtCpc (true = 50, false = 0). */
  function releasePct(project) {
    var v = project ? project.relPct : null;
    if (v !== '' && v !== null && v !== undefined && isFinite(Number(v))) return Math.max(0, Math.min(100, Number(v)));
    return project && project.halfAtCpc ? 50 : 0;
  }
  /* When the held retention comes back. */
  function retentionSchedule(project, held, received, today) {
    held = r2(held); received = r2(received);
    var out = { held: held, received: received, outstanding: r2(Math.max(0, held - received)), waiting: false, releases: [] };
    if (held <= 0) return out;
    var cpc = project && parseISO(project.cpcDate) ? project.cpcDate : '';
    var dlp = Math.max(0, num(project && project.dlpMonths));
    var parts;
    if (!cpc) {
      out.waiting = true;
      parts = [{ key: 'wait', amount: held, due: '' }];
    } else {
      var rel = releasePct(project);
      if (dlp > 0 && rel > 0 && rel < 100) {
        var first = r2(held * rel / 100);
        parts = [{ key: 'cpc', amount: first, due: cpc }, { key: 'dlp', amount: r2(held - first), due: addMonths(cpc, dlp) }];
      } else if (dlp > 0 && rel >= 100) parts = [{ key: 'cpc', amount: held, due: cpc }];
      else parts = [{ key: dlp > 0 ? 'dlp' : 'cpc', amount: held, due: addMonths(cpc, dlp) }];
    }
    var left = received;
    out.releases = parts.map(function (p) {
      var got = r2(Math.min(left, p.amount)); left = r2(left - got);
      var open = r2(p.amount - got);
      var days = p.due ? daysBetween(today, p.due) : null; /* positive: still in the future */
      var status = open <= 0.004 ? 'paid' : (!p.due ? 'waiting' : (days <= 0 ? 'due' : 'upcoming'));
      return { key: p.key, amount: p.amount, due: p.due, received: got, outstanding: open, days: days, status: status };
    });
    return out;
  }

  function signed(p) { return p && p.refund ? -num(p.amount) : num(p.amount); }
  function cashDir(p) { return p.refund ? (p.dir === 'in' ? 'out' : 'in') : p.dir; }   // where the money really went
  function compute(state, today) {
    today = today || todayISO();
    var projects = state.projects || [], parties = state.parties || [], docs = state.docs || [], pays = state.pays || [];
    var projById = {}, partyById = {}, docById = {};
    projects.forEach(function (p) { projById[p.id] = p; });
    parties.forEach(function (p) { partyById[p.id] = p; });
    docs.forEach(function (d) { docById[d.id] = d; });

    var paidByDoc = {};
    pays.forEach(function (p) { if (p.docId && docById[p.docId]) paidByDoc[p.docId] = r2((paidByDoc[p.docId] || 0) + signed(p)); });

    var docView = {};
    docs.forEach(function (d) {
      var claim = d.type === 'claim', ded = claim ? claimDeduct(d) : 0;
      var net = claim ? r2(num(d.amount) - num(d.retention) - ded) : r2(d.amount);
      var paid = paidByDoc[d.id] || 0;
      var open = r2(net - paid), out = Math.max(0, open), over = Math.max(0, r2(-open));
      /* money held up by a complaint is still owed, but not late: only what is owed beyond it is chased */
      var held = claim ? r2(Math.min(claimHeld(d), out)) : 0, chase = r2(out - held);
      var status = open <= 0.004 ? 'paid' : (paid > 0 ? 'part' : 'open');
      var late = null;
      if (status !== 'paid' && chase > 0.004 && d.dueDate) late = daysBetween(d.dueDate, today); /* positive: overdue */
      docView[d.id] = { net: net, paid: paid, outstanding: out, over: over, status: status, late: late, held: held, chase: chase, deduct: ded, issue: claim && num(d.held) > 0 };
    });

    function blank() {
      return { claimed: 0, claimNet: 0, retHeld: 0, retReceived: 0, received: 0, otherIn: 0, receivable: 0,
        billed: 0, directCost: 0, cost: 0, paid: 0, payable: 0, claims: 0, bills: 0, held: 0, deducted: 0, deposit: 0, depBack: 0 };
    }
    var catIds = catList(state.settings).map(function (c) { return c.id; });
    function blankCats() { var o = {}; catIds.forEach(function (k) { o[k] = 0; }); return o; }
    var stats = {}, company = blank(), total = blank();
    company.costBy = blankCats(); total.costBy = blankCats();
    projects.forEach(function (p) { stats[p.id] = blank(); stats[p.id].costBy = blankCats(); });
    var bucket = function (pid) { return stats[pid] || company; };

    var partyStats = {};
    parties.forEach(function (p) { partyStats[p.id] = { billed: 0, paid: 0, payable: 0, direct: 0 }; });

    docs.forEach(function (d) {
      var s = bucket(d.projectId), v = docView[d.id];
      if (d.type === 'claim') {
        s.claims++; s.claimed += num(d.amount); s.claimNet += v.net; s.retHeld += num(d.retention); s.receivable += v.outstanding;
        s.held += v.held; s.deducted += v.deduct;
        if (claimKind(d) === 'dep') s.deposit += num(d.amount); else s.depBack += Math.max(0, num(d.back));
      } else {
        s.bills++; s.billed += num(d.amount); s.payable += v.outstanding;
        s.costBy[catKey(d.cat, partyById[d.partyId] && partyById[d.partyId].kind, catIds)] += num(d.amount);
        var ps = partyStats[d.partyId]; if (ps) { ps.billed += num(d.amount); ps.payable += v.outstanding; }
      }
    });
    /* a refund is kept with the money it gives back: money back to a client lowers what came in on that claim,
       money back from a supplier lowers what was paid on that bill (and the cost when it was paid without a bill) */
    pays.forEach(function (p) {
      var s = bucket(p.projectId), a = signed(p);
      if (p.dir === 'in') {
        s.received += a;
        if (p.kind === 'retention') s.retReceived += a;
        else if (!(p.docId && docById[p.docId])) s.otherIn += a;
      } else {
        s.paid += a;
        var linked = p.docId ? docById[p.docId] : null;
        if (!linked) { s.directCost += a; s.costBy[catKey(p.cat, partyById[p.partyId] && partyById[p.partyId].kind, catIds)] += a; }
        var ps = partyStats[p.partyId] || (linked && partyStats[linked.partyId]); if (ps) { ps.paid += a; if (!linked) ps.direct += a; }
      }
    });

    var keys = Object.keys(blank());
    function finish(s) {
      keys.forEach(function (k) { s[k] = r2(s[k]); });
      s.cost = r2(s.billed + s.directCost);
      s.retOutstanding = r2(Math.max(0, s.retHeld - s.retReceived));
      s.income = r2(s.claimed - s.deducted + s.otherIn);   // what the client took off a claim at the end is not income
      s.depLeft = r2(s.deposit - s.depBack);                // the deposit not taken back yet (below 0: more was taken back than was paid)
      s.profit = r2(s.income - s.cost);
      s.margin = s.income > 0 ? s.profit / s.income * 100 : 0;
      s.cash = r2(s.received - s.paid);
      catIds.forEach(function (k) { s.costBy[k] = r2(s.costBy[k]); });
      return s;
    }
    var retention = [];
    projects.forEach(function (p) {
      var s = finish(stats[p.id]);
      s.sharePct = p.sharePct === undefined || p.sharePct === null || p.sharePct === '' ? 5 : Math.max(0, num(p.sharePct));
      s.share = s.profit > 0 ? r2(s.profit * s.sharePct / 100) : 0;
      s.contract = r2(p.contract);
      s.unclaimed = r2(Math.max(0, s.contract - s.claimed));
      s.claimedPct = s.contract > 0 ? Math.min(100, s.claimed / s.contract * 100) : 0;
      s.receivedPct = s.contract > 0 ? Math.min(100, (s.received - s.otherIn) / s.contract * 100) : 0;
      s.schedule = retentionSchedule(p, s.retHeld, s.retReceived, today);
      /* After the work is done: what is still to come in counts the part of the contract not claimed yet as well as claims
         not paid and retention held; settled means nothing is left to come in and nothing is owed to suppliers.
         A completion date still ahead means the work is in progress. */
      /* still to come in = the contract sum (or the claims, when variations take them higher) less what came in for it,
         claim payments and retention alike, and less what the client deducted at the end; other income is not part of it.
         So received + still to receive + deducted = that sum. Money held up by a complaint is part of it. */
      s.toReceive = r2(Math.max(0, Math.max(s.contract, s.claimed) - s.deducted - (s.received - s.otherIn)));
      var settled = (s.claims > 0 || s.contract > 0) && s.toReceive <= 0.004 && s.payable <= 0.004;
      s.status = !parseISO(p.cpcDate) || p.cpcDate > today ? 'active' : (settled ? 'settled' : 'done');
      if (s.retHeld > 0) retention.push({ project: p, schedule: s.schedule });
    });
    finish(company);
    var shareSum = 0;
    projects.forEach(function (p) { keys.forEach(function (k) { total[k] += stats[p.id][k]; }); catIds.forEach(function (k) { total.costBy[k] += stats[p.id].costBy[k]; }); shareSum += stats[p.id].share; });
    keys.forEach(function (k) { total[k] += company[k]; });
    catIds.forEach(function (k) { total.costBy[k] += company.costBy[k]; });
    finish(total);
    total.share = r2(shareSum);
    total.contract = r2(projects.reduce(function (a, p) { return a + num(p.contract); }, 0));
    Object.keys(partyStats).forEach(function (id) {
      var ps = partyStats[id]; ps.billed = r2(ps.billed); ps.paid = r2(ps.paid); ps.payable = r2(ps.payable); ps.direct = r2(ps.direct);
      ps.total = r2(ps.billed + ps.direct);
    });

    /* Things to chase, most urgent first */
    var follow = [];
    docs.forEach(function (d) {
      var v = docView[d.id]; if (v.status === 'paid' || !(v.chase > 0.004)) return;   // all that is left is held up by a complaint: not chased
      var proj = projById[d.projectId], party = partyById[d.partyId];
      var soon = v.late !== null && v.late <= 0 && v.late >= -7;
      if (!(v.late > 0 || soon)) return;
      follow.push({
        kind: d.type, level: v.late > 0 ? 'late' : 'soon', days: v.late, amount: v.chase,
        docId: d.id, projectId: d.projectId, ref: d.ref || '', who: d.type === 'claim' ? (proj ? (proj.client || proj.name) : '') : (party ? party.name : ''),
        projectName: proj ? proj.name : '', due: d.dueDate
      });
    });
    /* "time to collect": what a client owes on a project has reached the amount the user set */
    var generalTrigger = num(state.settings && state.settings.triggerAmount);
    projects.forEach(function (p) {
      var trig = num(p.triggerAmount) > 0 ? num(p.triggerAmount) : generalTrigger, s = stats[p.id];
      s.trigger = trig;
      var owed = r2(s.receivable - s.held);   // held up by a complaint: not chased
      if (trig > 0 && owed >= trig) follow.push({ kind: 'trigger', level: 'late', days: 0, amount: owed, threshold: trig, projectId: p.id, projectName: p.name, who: p.client || p.name });
    });
    var retDue = 0, retSoon = 0;
    retention.forEach(function (r) {
      r.schedule.releases.forEach(function (x) {
        if (x.status === 'due') {
          retDue += x.outstanding;
          follow.push({ kind: 'retention', level: 'late', days: -x.days, amount: x.outstanding, projectId: r.project.id, projectName: r.project.name, who: r.project.client || '', due: x.due, part: x.key });
        } else if (x.status === 'upcoming' && x.days <= 60) {
          retSoon += x.outstanding;
          follow.push({ kind: 'retention', level: 'soon', days: -x.days, amount: x.outstanding, projectId: r.project.id, projectName: r.project.name, who: r.project.client || '', due: x.due, part: x.key });
        }
      });
    });
    var rank = { late: 0, soon: 1 };
    follow.sort(function (a, b) { return (rank[a.level] - rank[b.level]) || (b.days - a.days) || (b.amount - a.amount); });

    /* last 6 months of cash in and out */
    var months = [], base = parseISO(today) || new Date();
    for (var i = 5; i >= 0; i--) {
      var d = new Date(base.getFullYear(), base.getMonth() - i, 1);
      months.push({ key: d.getFullYear() + '-' + pad(d.getMonth() + 1), month: d.getMonth() + 1, year: d.getFullYear(), in: 0, out: 0 });
    }
    var mIdx = {}; months.forEach(function (m, i) { mIdx[m.key] = i; });
    pays.forEach(function (p) {
      var m = months[mIdx[String(p.date || '').slice(0, 7)]];
      if (m) m[p.dir === 'in' ? 'in' : 'out'] += num(p.amount);
    });
    months.forEach(function (m) { m.in = r2(m.in); m.out = r2(m.out); });

    retention.sort(function (a, b) {
      var da = nextDue(a.schedule), db = nextDue(b.schedule);
      return da < db ? -1 : da > db ? 1 : 0;
    });

    return { today: today, projById: projById, partyById: partyById, docById: docById, docView: docView,
      stats: stats, company: company, total: total, partyStats: partyStats, follow: follow,
      retention: retention, retDue: r2(retDue), retSoon: r2(retSoon), months: months };
  }
  function nextDue(s) {
    var open = s.releases.filter(function (x) { return x.status !== 'paid'; });
    if (!open.length) return '9999-99-99';
    return open[0].due || '9998-99-99';
  }

  /* One supplier's or contractor's account: every bill (in) and payment (out) with the balance still owed after each.
     A payment with no bill counts as billed and paid at once, so it leaves the balance unchanged. */
  function partyStatement(state, partyId) {
    var docById = {}; (state.docs || []).forEach(function (d) { docById[d.id] = d; });
    var rows = [];
    (state.docs || []).forEach(function (d) {
      if (d.type === 'bill' && d.partyId === partyId) rows.push({ kind: 'bill', id: d.id, date: d.date || '', ref: d.ref || '', desc: d.desc || '', projectId: d.projectId || '', inAmt: r2(d.amount), outAmt: 0, createdAt: d.createdAt || 0 });
    });
    (state.pays || []).forEach(function (p) {
      if (p.dir !== 'out') return;
      var doc = p.docId ? docById[p.docId] : null;
      if (doc ? doc.partyId !== partyId : p.partyId !== partyId) return;
      rows.push({ kind: p.refund ? 'refund' : doc ? 'pay' : 'direct', id: p.id, date: p.date || '', ref: doc ? doc.ref || '' : '', desc: p.note || '', projectId: p.projectId || '', inAmt: doc ? 0 : signed(p), outAmt: signed(p), createdAt: p.createdAt || 0 });
    });
    rows.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : ((a.kind === 'bill' ? 0 : 1) - (b.kind === 'bill' ? 0 : 1)) || (a.createdAt - b.createdAt); });
    var bal = 0, tin = 0, tout = 0;
    rows.forEach(function (r) { bal = r2(bal + r.inAmt - r.outAmt); tin += r.inAmt; tout += r.outAmt; r.balance = bal; });
    return { rows: rows, totalIn: r2(tin), totalOut: r2(tout), balance: bal };
  }

  /* A one-day calendar entry (.ics) so a phone calendar can remind him */
  function icsEvent(o) {
    var d = String(o.date || '').replace(/-/g, '');
    var next = addDays(o.date, 1).replace(/-/g, '');
    var escT = function (t) { return String(t == null ? '' : t).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, '\\n'); };
    var stamp = String(o.stamp || '20260101T000000Z');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Accounting App//EN', 'BEGIN:VEVENT', 'UID:' + escT(o.uid || (d + '-retention')) + '@accounting-app',
      'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + next, 'SUMMARY:' + escT(o.title), 'DESCRIPTION:' + escT(o.desc)].concat(o.rrule ? ['RRULE:' + o.rrule] : []).concat([
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escT(o.title), 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR']).join('\r\n') + '\r\n';
  }

  /* the same event as a Google Calendar link: an all-day event the person confirms on Google's own page */
  function gcalUrl(o) {
    var d = String(o.date || '').replace(/-/g, ''), next = addDays(o.date, 1).replace(/-/g, '');
    var q = ['action=TEMPLATE', 'text=' + encodeURIComponent(String(o.title || '')), 'dates=' + d + '/' + next, 'details=' + encodeURIComponent(String(o.desc || ''))];
    if (o.rrule) q.push('recur=' + encodeURIComponent('RRULE:' + o.rrule));
    return 'https://calendar.google.com/calendar/render?' + q.join('&');
  }

  /* CSV text, with a BOM so Excel reads the Chinese correctly */
  function toCSV(rows) {
    return '\ufeff' + rows.map(function (r) {
      return r.map(function (c) {
        var s = c == null ? '' : String(c);
        if (/^[=+\-@\t\r]/.test(s) && isNaN(Number(s))) s = "'" + s; /* stop Excel running it as a formula */
        return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    }).join('\r\n');
  }

  /* Example books, clearly flagged demo:true so they can be removed in one go */
  var DEMO = {
    zh: { tag: '（示范）', p1: 'Taman Seri 双层店屋', p2: 'Jalan Kebun 厂房翻新', c1: 'Ah Seng 泥水工程', w: '工地工人',
      d1: '地基和底层结构', d2: '一楼结构', d3: '屋顶和砌砖', d4: '混凝土 G30', d5: '钢筋和五金', d6: '泥水工程第一期', d7: '泥水工程第二期', d8: '电线工程', d9: '拆除和地面', d10: '完工 Claim', d11: '拆除和泥水', d12: '材料',
      n1: '先付一部分', n2: '挖泥机租金', n3: '完工放一半', n4: '11 月工钱', n5: '管工薪水' },
    en: { tag: '(Sample) ', p1: 'Taman Seri double-storey shoplots', p2: 'Jalan Kebun factory renovation', c1: 'Ah Seng Brickworks', w: 'Site workers',
      d1: 'Foundation and ground floor structure', d2: 'First floor structure', d3: 'Roof and brickwork', d4: 'Concrete G30', d5: 'Rebar and hardware', d6: 'Wet works, stage 1', d7: 'Wet works, stage 2', d8: 'Wiring works', d9: 'Demolition and flooring', d10: 'Final claim', d11: 'Demolition and wet works', d12: 'Materials',
      n1: 'Part payment', n2: 'Excavator rental', n3: 'Half released at completion', n4: 'November wages', n5: 'Supervisor salary' },
    ms: { tag: '(Contoh) ', p1: 'Rumah kedai dua tingkat Taman Seri', p2: 'Ubah suai kilang Jalan Kebun', c1: 'Kerja Bata Ah Seng', w: 'Pekerja tapak',
      d1: 'Asas dan struktur tingkat bawah', d2: 'Struktur tingkat satu', d3: 'Bumbung dan kerja bata', d4: 'Konkrit G30', d5: 'Besi dan perkakasan', d6: 'Kerja simen, peringkat 1', d7: 'Kerja simen, peringkat 2', d8: 'Kerja pendawaian', d9: 'Perobohan dan lantai', d10: 'Claim akhir', d11: 'Perobohan dan kerja simen', d12: 'Bahan',
      n1: 'Bayaran sebahagian', n2: 'Sewa jengkaut', n3: 'Separuh dilepaskan semasa siap', n4: 'Upah November', n5: 'Gaji penyelia' }
  };
  function demoData(today, lang) {
    today = today || todayISO();
    var L = DEMO[lang] || DEMO.zh;
    var D = function (n) { return addDays(today, n); };
    var P = function (o) { o.demo = true; o.createdAt = Date.now(); return o; };
    var projects = [
      P({ id: 'demo-p1', name: L.tag + L.p1, client: 'Seri Maju Development', contract: 850000, startDate: D(-170), retPct: 10, retCapPct: 5, cpcDate: '', dlpMonths: 6, halfAtCpc: true, termDays: 30, sharePct: 5, note: '' }),
      P({ id: 'demo-p2', name: L.tag + L.p2, client: 'KL Precision Sdn Bhd', contract: 320000, startDate: D(-400), retPct: 10, retCapPct: 5, cpcDate: D(-170), dlpMonths: 6, halfAtCpc: true, termDays: 30, sharePct: 5, note: '' })
    ];
    var parties = [
      P({ id: 'demo-s1', name: L.tag + 'Hup Seng Hardware', kind: 'supplier', phone: '', termDays: 30, note: '' }),
      P({ id: 'demo-s2', name: L.tag + 'YTL Ready Mix', kind: 'supplier', phone: '', termDays: 30, note: '' }),
      P({ id: 'demo-c1', name: L.tag + L.c1, kind: 'contractor', phone: '', termDays: 14, note: '' }),
      P({ id: 'demo-c2', name: L.tag + 'Rahman Electrical', kind: 'contractor', phone: '', termDays: 14, note: '' })
    ];
    var docs = [], pays = [];
    var claim = function (id, pid, day, ref, desc, amount, ret) { docs.push(P({ id: id, type: 'claim', projectId: pid, partyId: '', date: D(day), ref: ref, desc: desc, amount: amount, retention: ret, dueDate: D(day + 30) })); };
    var bill = function (id, pid, party, day, ref, desc, amount, term, cat) { docs.push(P({ id: id, type: 'bill', projectId: pid, partyId: party, date: D(day), ref: ref, desc: desc, amount: amount, retention: 0, dueDate: D(day + term), cat: cat })); };
    var pin = function (id, pid, day, kind, docId, amount, note) { pays.push(P({ id: id, dir: 'in', kind: kind, projectId: pid, partyId: '', docId: docId, date: D(day), amount: amount, cat: '', note: note || '' })); };
    var pout = function (id, pid, party, day, docId, amount, cat, note) { pays.push(P({ id: id, dir: 'out', kind: docId ? 'bill' : 'direct', projectId: pid, partyId: party, docId: docId, date: D(day), amount: amount, cat: cat || '', note: note || '' })); };

    claim('demo-d1', 'demo-p1', -140, 'Claim 1', L.d1, 170000, 17000);
    claim('demo-d2', 'demo-p1', -95, 'Claim 2', L.d2, 212500, 21250);
    claim('demo-d3', 'demo-p1', -42, 'Claim 3', L.d3, 127500, 4250);
    pin('demo-y1', 'demo-p1', -112, 'claim', 'demo-d1', 153000);
    pin('demo-y2', 'demo-p1', -60, 'claim', 'demo-d2', 191250);
    pin('demo-y3', 'demo-p1', -8, 'claim', 'demo-d3', 60000, L.n1);
    bill('demo-d4', 'demo-p1', 'demo-s2', -130, 'INV-2291', L.d4, 68000, 30, 'material');
    bill('demo-d5', 'demo-p1', 'demo-s1', -100, 'HS-10442', L.d5, 54300, 30, 'material');
    bill('demo-d6', 'demo-p1', 'demo-c1', -90, 'AS-07', L.d6, 96000, 14, 'subcon');
    bill('demo-d7', 'demo-p1', 'demo-c1', -35, 'AS-09', L.d7, 88000, 14, 'subcon');
    bill('demo-d8', 'demo-p1', 'demo-c2', -5, 'RE-118', L.d8, 31500, 14, 'subcon');
    pout('demo-y4', 'demo-p1', 'demo-s2', -105, 'demo-d4', 68000);
    pout('demo-y5', 'demo-p1', 'demo-s1', -72, 'demo-d5', 54300);
    pout('demo-y6', 'demo-p1', 'demo-c1', -80, 'demo-d6', 96000);
    pout('demo-y7', 'demo-p1', 'demo-c1', -20, 'demo-d7', 50000);
    pout('demo-y8', 'demo-p1', '', -50, '', 4200, 'machine', L.n2);
    pout('demo-y15', 'demo-p1', '', -21, '', 18000, 'wages', L.n4);

    claim('demo-d9', 'demo-p2', -360, 'Claim 1', L.d9, 140000, 14000);
    claim('demo-d10', 'demo-p2', -200, 'Claim 2', L.d10, 180000, 2000);
    pin('demo-y9', 'demo-p2', -330, 'claim', 'demo-d9', 126000);
    pin('demo-y10', 'demo-p2', -165, 'claim', 'demo-d10', 178000);
    pin('demo-y11', 'demo-p2', -150, 'retention', '', 8000, L.n3);
    bill('demo-d11', 'demo-p2', 'demo-c1', -340, 'AS-02', L.d11, 118000, 14, 'subcon');
    bill('demo-d12', 'demo-p2', 'demo-s1', -250, 'HS-09811', L.d12, 79500, 30, 'material');
    pout('demo-y12', 'demo-p2', 'demo-c1', -320, 'demo-d11', 118000);
    pout('demo-y13', 'demo-p2', 'demo-s1', -215, 'demo-d12', 79500);
    pout('demo-y14', 'demo-p2', '', -230, '', 24000, 'wages', L.n5);
    return { projects: projects, parties: parties, docs: docs, pays: pays };
  }

  var api = { num: num, r2: r2, todayISO: todayISO, parseISO: parseISO, addDays: addDays, addMonths: addMonths,
    daysBetween: daysBetween, parseMoney: parseMoney, fmtNum: fmtNum, newId: newId, suggestRetention: suggestRetention,
    retentionSchedule: retentionSchedule, releasePct: releasePct, compute: compute, toCSV: toCSV, demoData: demoData,
    CK_KEYS: CK_KEYS, claimKindList: claimKindList, claimKind: claimKind, claimWork: claimWork, holdsRet: holdsRet, depMode: depMode, claimHeld: claimHeld, claimDeduct: claimDeduct,
    CAT_KEYS: CAT_KEYS, catKey: catKey, catList: catList, KIND_KEYS: KIND_KEYS, kindList: kindList, partyStatement: partyStatement, icsEvent: icsEvent, gcalUrl: gcalUrl, signed: signed, cashDir: cashDir };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AcctCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
