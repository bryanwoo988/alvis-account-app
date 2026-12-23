/* A stand-in for cloud.js, for looking at the signed-in screens in a real browser without a Google account.
   Nothing here talks to any server: a made-up person owns two made-up companies kept in this page's memory, and was
   invited to a third. Never part of the app itself: it is only put in a preview folder next to a copy of the app. */
(function () {
  var K = window.AcctCore, heard = [], uid = 'demoUser1', B2 = uid + '~beta0001', B3 = uid + '~gamma002', J = 'otherOwner9';
  function emit() { heard.slice().forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
  var q = new URLSearchParams(location.search);
  try { if (q.get('sb')) localStorage.setItem('acct.book', q.get('sb')); } catch (e) { /* private mode */ }
  var demo = K.demoData(undefined, (function () { try { return localStorage.getItem('acct.lang') || 'en'; } catch (e) { return 'en'; } })());
  ['projects', 'parties', 'docs', 'pays'].forEach(function (c) { demo[c].forEach(function (o) { delete o.demo; Object.keys(o).forEach(function (k) { if (typeof o[k] === 'string') o[k] = o[k].replace(/^（示范）|^\(Sample\) |^\(Contoh\) /, ''); }); }); });
  var t = K.todayISO(), d = function (n) { return K.addDays(t, n); }, st = { createdAt: Date.now() - 5 * 86400000, updatedAt: Date.now() - 5 * 86400000 };
  function P(o) { return Object.assign({}, st, o); }
  var data = {};
  data[uid] = { projects: demo.projects, parties: demo.parties, docs: demo.docs, pays: demo.pays, log: [], rems: [], quotes: [],
    settings: { company: 'Kawan Build Sdn Bhd', currency: 'RM', groups: [{ id: 'gA', name: 'Boss Tan' }, { id: 'gB', name: 'Datuk Lim Holdings' }] } };
  if (demo.projects[0]) { demo.projects[0].groupId = 'gA'; demo.projects[0].groupIds = ['gA', 'gB']; } if (demo.projects[1]) demo.projects[1].groupId = 'gB';
  data[B2] = { projects: [P({ id: 'bp1', name: 'Kedai Baru Taman Maju', client: 'Maju Jaya Sdn Bhd', contract: 115000, startDate: d(-60), retPct: 10, retCapPct: 5, cpcDate: '', dlpMonths: 6, halfAtCpc: true, termDays: 30, sharePct: 5, note: '' })],
    parties: [P({ id: 'bv1', name: 'Ah Seng Hardware', kind: 'supplier', phone: '', termDays: 30, note: '' })],
    docs: [P({ id: 'bc1', type: 'claim', projectId: 'bp1', partyId: '', date: d(-45), ref: 'Claim 1', desc: '', amount: 34500, retention: 3450, dueDate: d(-15) }),
      P({ id: 'bb1', type: 'bill', projectId: 'bp1', partyId: 'bv1', date: d(-20), ref: 'INV-204', desc: '', amount: 8200, retention: 0, dueDate: d(3), cat: 'material' })],
    pays: [], log: [], rems: [{ id: 'br1', title: 'Renew trading licence', projectId: '', date: d(0), repeat: 'once', note: '' }], quotes: [],
    settings: { company: 'Beta Trading', currency: 'RM', notify: {} } };
  data[B3] = { projects: [], parties: [], docs: [], pays: [], log: [], rems: [], quotes: [], settings: { company: 'Gamma Renovation', currency: 'RM', hidden: true } };
  data[J] = { projects: [P({ id: 'jp1', name: 'Bangsar Office Fit-out', client: 'Maju Holdings', contract: 260000, startDate: d(-90), retPct: 10, retCapPct: 5, cpcDate: '', dlpMonths: 6, halfAtCpc: true, termDays: 30 })], parties: [],
    docs: [P({ id: 'jc1', type: 'claim', projectId: 'jp1', partyId: '', date: d(-30), ref: 'Claim 2', desc: '', amount: 52000, retention: 5200, dueDate: d(0) })], pays: [], log: [], rems: [], quotes: [], settings: { company: 'Maju Holdings', currency: 'RM' } };
  try { if (q.get('noname')) data[uid].settings.company = ''; } catch (e) { /* none */ }
  /* ?many=1: a company with four groups, a dozen projects (some in no group) and four tenders, to look at the Projects page full */
  /* ?big=1: a company with many groups and projects, several projects in more than one group, for trying the screens with a lot in them */
  if (q.get('big')) (function () {
    var D0 = data[uid], names = ['Boss Tan', 'Datuk Lim Holdings', 'Encik Rahman', 'Mr Wong Properties', 'Puan Siti', 'KL Precision', 'Seri Maju Development', 'Ah Hock'];
    D0.settings.groups = names.map(function (n, i) { return { id: 'g' + i, name: n }; });
    for (var i = 0; i < 36; i++) {
      var gs = ['g' + (i % 8)]; if (i % 3 === 0) gs.push('g' + ((i + 3) % 8)); if (i % 7 === 0) gs.push('g' + ((i + 5) % 8));
      D0.projects.push(P({ id: 'bigp' + i, name: ['Taman', 'Bandar', 'Kedai', 'Rumah', 'Kilang', 'Pejabat'][i % 6] + ' ' + ['Maju', 'Jaya', 'Indah', 'Sentosa', 'Baru', 'Permai'][(i * 5) % 6] + ' Lot ' + (100 + i * 7), client: names[i % 8], contract: 80000 + i * 23500, startDate: d(-30 - i * 9), retPct: 10, retCapPct: 5, cpcDate: i % 5 === 4 ? d(-10) : '', dlpMonths: 12, halfAtCpc: true, relPct: 50, termDays: 30, sharePct: 5, note: '', status: i % 9 === 8 ? 'settled' : (i % 5 === 4 ? 'done' : 'active'), groupIds: gs, groupId: gs[0] }));
      D0.docs.push(P({ id: 'bigc' + i, type: 'claim', projectId: 'bigp' + i, partyId: '', date: d(-20 - i), ref: 'Claim 1', desc: '', amount: 12000 + i * 900, retention: 1200 + i * 90, dueDate: d(10 - i) }));
    }
  })();
  /* ?stages=1: one project claimed in kinds (1.17.0): a deposit, progress claims that take it back, a final claim held up by a complaint */
  try { if (q.get('stages')) (function () {
    var D = data[uid], zh = (localStorage.getItem('acct.lang') || 'en') === 'zh';
    D.projects.push(P({ id: 's1', name: zh ? '陈先生新家装修' : 'Chan family home renovation', client: zh ? '陈先生' : 'Mr Chan', contract: 100000, startDate: d(-290), retPct: 10, retCapPct: 5, cpcDate: d(-22), dlpMonths: 6, relPct: 50, termDays: 30, sharePct: 5, note: '', depMode: 'next', noRet: ['dep'], groupId: '', groupIds: [] }));
    var c = function (id, kind, day, ref, o) { D.docs.push(P(Object.assign({ id: id, type: 'claim', kind: kind, projectId: 's1', partyId: '', date: d(day), ref: ref, desc: '', retention: 0, dueDate: d(day + 30) }, o))); };
    var y = function (id, doc, day, amt) { D.pays.push(P({ id: id, dir: 'in', kind: 'claim', projectId: 's1', docId: doc, partyId: '', date: d(day), amount: amt, note: '' })); };
    c('s1d', 'dep', -290, zh ? '押金' : 'Deposit', { amount: 10000 }); y('s1y1', 's1d', -285, 10000);
    c('s1c2', 'prog', -250, 'Claim 2', { work: 20000, back: 10000, amount: 10000, retention: 2000 }); y('s1y2', 's1c2', -225, 8000);
    c('s1c3', 'prog', -110, 'Claim 3', { amount: 40000, retention: 3000 }); y('s1y3', 's1c3', -85, 37000);
    c('s1c4', 'final', -22, 'Claim 4', { amount: 40000, held: 8000, issue: zh ? '业主投诉浴室瓷砖裂' : 'Owner says the bathroom tiles cracked' }); y('s1y4', 's1c4', -8, 32000);
  })(); } catch (e) { console.error(e); }
  try { if (q.get('many')) (function () {
    var D = data[uid], zh = (localStorage.getItem('acct.lang') || 'en') === 'zh';
    D.settings.groups = [{ id: 'gA', name: 'Boss Tan' }, { id: 'gB', name: 'Datuk Lim Holdings' }, { id: 'gC', name: zh ? '陈老板' : 'Mr Chan' }, { id: 'gD', name: 'Seri Maju Group' }];
    var mk = function (id, name, client, contract, start, gids, claimed, got, cpc) {
      D.projects.push(P({ id: id, name: name, client: client, contract: contract, startDate: d(start), retPct: 10, retCapPct: 5, cpcDate: cpc ? d(cpc) : '', dlpMonths: 6, relPct: 50, termDays: 30, sharePct: 5, note: '', groupId: gids[0] || '', groupIds: gids }));
      if (claimed) D.docs.push(P({ id: id + 'c', type: 'claim', projectId: id, partyId: '', date: d(start + 20), ref: 'Claim 1', desc: '', amount: claimed, retention: Math.round(claimed * 0.1), dueDate: d(start + 50) }));
      if (got) D.pays.push(P({ id: id + 'r', dir: 'in', kind: 'claim', projectId: id, docId: id + 'c', partyId: '', date: d(start + 40), amount: got, note: '' }));
    };
    mk('m1', zh ? '陈先生新家装修' : 'Chan family home renovation', zh ? '陈先生' : 'Mr Chan', 100000, -80, ['gC'], 60000, 54000, -5);
    mk('m2', zh ? '家私工厂扩建' : 'Furniture factory extension', 'Ms Lee', 200000, -30, ['gC'], 40000, 0);
    mk('m3', 'Wisma Seri Maju Block B', 'Seri Maju Development Sdn Bhd', 1850000, -200, ['gD'], 1200000, 1080000);
    mk('m4', 'Seri Maju Show Unit', 'Seri Maju Development Sdn Bhd', 95000, -150, ['gD'], 95000, 85500, -60);
    mk('m5', 'Jalan Ampang Office Fit-out', 'Boss Tan', 320000, -45, ['gA'], 96000, 86400);
    mk('m6', zh ? '黄先生店面装修' : 'Wong shop renovation', 'Mr Wong', 48000, -12, [], 0, 0);
    mk('m7', 'Klang Warehouse Roof Repair', 'KL Logistics', 76500, -25, [], 30000, 0);
    D.quotes = [
      { id: 'q1', q: true, name: "Mr Lim's Shop", client: 'Mr Lim', amount: 50000, sentDate: d(-1), date: d(1), status: 'open', createdAt: Date.now() - 86400000, updatedAt: Date.now() - 86400000 },
      { id: 'q2', q: true, name: 'Lee Family Office', client: 'Mr Lee', amount: 25000, sentDate: d(-1), date: d(1), status: 'open', createdAt: Date.now() - 86000000, updatedAt: Date.now() - 86000000 },
      { id: 'q3', q: true, name: 'Kepong Clinic Renovation', client: 'Klinik Kepong', amount: 138000, sentDate: d(-20), date: d(-6), status: 'open', createdAt: Date.now() - 20 * 86400000, updatedAt: Date.now() - 20 * 86400000 },
      { id: 'q4', q: true, name: 'Bangsar Café', client: 'Ms Tan', amount: 62000, sentDate: d(-40), date: d(-26), status: 'lost', createdAt: Date.now() - 40 * 86400000, updatedAt: Date.now() - 10 * 86400000 }];
  })(); } catch (e) { console.error(e); }
  try { if (q.get('tq') && q.get('many')) { var QD = data[uid].quotes, mq = function (id, name, client, amount, sent, ask, status) { QD.push({ id: id, q: true, name: name, client: client, amount: amount, sentDate: d(sent), date: status === 'open' ? d(ask) : '', status: status, createdAt: Date.now() + sent * 86400000, updatedAt: Date.now() + sent * 86400000 }); };
    mq('q5', 'Cheras Townhouse Extension', 'Mr Ong', 85000, -10, 4, 'open'); mq('q6', 'Puchong Factory Mezzanine', 'PFM Industries', 240000, -8, 6, 'open');
    mq('q7', 'Ampang Bungalow Kitchen', 'Mrs Kaur', 42000, -5, 9, 'open'); mq('q8', 'Subang Office Partition', 'Subang Tech Sdn Bhd', 36500, -3, 11, 'open');
    mq('q9', 'Kajang School Canteen', 'SK Kajang', 118000, -15, -2, 'open'); mq('q10', 'Rawang Warehouse Floor', 'RW Logistics', 156000, -4, 10, 'open');
    mq('q11', 'Bukit Jalil Condo Unit', 'Mr Teo', 58000, -30, 0, 'won'); mq('q12', 'Shah Alam Showroom', 'SA Motors', 210000, -45, 0, 'lost'); } } catch (e) { console.error(e); }
  try { if (q.get('seenv')) localStorage.setItem('acct.seenv', q.get('seenv')); } catch (e) { /* none */ }
  try { if (q.get('fab')) localStorage.setItem('acct.fabpos', q.get('fab')); else localStorage.removeItem('acct.fabpos'); } catch (e) { /* none */ }
  try { if (q.get('fold') !== null) { var fo = {}; (q.get('fold') || '').split(',').filter(Boolean).forEach(function (g) { fo[uid + '|' + g] = 1; }); localStorage.setItem('acct.fold', JSON.stringify(fo)); } } catch (e) { /* none */ }
  /* ?stuck=1: no company ever answers, the library neither, and a fresh load was tried a moment ago: the screen with the two buttons */
  try { if (q.get('stuck')) { window.__stub = { hang: {}, alive: { ok: false, how: 'late' } }; Object.keys(data).forEach(function (id) { window.__stub.hang[id] = 'silent'; }); sessionStorage.setItem('acct.rl', String(Date.now() - 30000)); } } catch (e) { /* none */ }
  var stores = {};
  var madeCodes = {};   /* the codes made in this page: book id -> { code: group id } */
  try { if (q.get('gcode')) { madeCodes[uid] = {}; madeCodes[uid][q.get('gcode')] = 'gA'; } } catch (e) { /* none */ }
  /* one invited person, kept so the owner's switches stay put (?sw=1101: claims, retention, costs, profit) */
  var V1 = { uid: 'v1', name: 'Tan Wei Ming', email: 'tan@example.com', joined: Date.now() - 86400000, groups: ['gA'], claims: true, ret: true, costs: false, profit: false };
  try { var sq = q.get('sw'); if (sq && /^[01]{4}$/.test(sq)) ['claims', 'ret', 'costs', 'profit'].forEach(function (k, i) { V1[k] = sq[i] === '1'; }); } catch (e) { /* none */ }
  function list() {
    var mine = function (id, first, created) { var s = data[id].settings; return { id: id, mine: true, first: first, name: s.company || '', codes: Object.assign({}, madeCodes[id] || {}), viewers: id === uid ? [V1] : [], v2: true, hidden: s.hidden === true, created: created, settings: s }; };
    return [mine(uid, true, 1)].concat([B2, B3].filter(function (id) { return data[id]; }).map(function (id, i) { return mine(id, false, i + 2); }), [{ id: J, mine: false, name: 'Maju Holdings', lim: { groups: ['g'], costs: false } }]);
  }
  function openStore(bookId) {
    var D = data[bookId], cb = null, cs = null, ro = bookId === J;
    var s = { cloud: true, strict: true, ro: ro, bookId: bookId,
      lim: function () { return { known: true, groups: 1, costs: false }; },
      start: function (onData, onSettings) {
        /* for the tests of a company that does not open: __stub.hang[bookId] = 'silent' (nothing ever comes), 'throw', or a number (comes after that many ms) */
        var hg = window.__stub && window.__stub.hang && window.__stub.hang[bookId];
        if (hg === 'throw') throw new Error('The client has already been terminated.');
        if (hg === 'silent') { cb = onData; cs = onSettings; return; }
        cb = onData; cs = onSettings; setTimeout(function () { if (!cb) return; ['projects', 'parties', 'docs', 'pays', 'log', 'rems', 'quotes'].forEach(function (c) { cb(c, (ro && (c === 'rems' || c === 'quotes' || c === 'parties') ? [] : D[c]).slice(), true); }); cs(Object.assign({}, D.settings)); }, typeof hg === 'number' ? hg : 30); },
      stop: function () { cb = null; cs = null; }, gone: function () { return false; }, canFold: function () { return true; },
      commit: function (ops) { if (ro) return Promise.reject({ code: 'permission-denied' });
        if (window.__stub && window.__stub.save === 'stuck') return Promise.reject({ code: 'stuck', how: 'late' });   /* for the test of a save the phone's database never takes */
        ops.forEach(function (op) { var c = op.c, l = D[c] || (D[c] = []); if (op.t === 'put') { var i = l.findIndex(function (x) { return x.id === op.o.id; }); if (i >= 0) l[i] = op.o; else l.push(op.o); } else if (op.t === 'del') D[c] = l.filter(function (x) { return x.id !== op.id; }); });
        var seen = {}; ops.forEach(function (op) { if (!seen[op.c] && cb) { seen[op.c] = 1; cb(op.c, D[op.c].slice(), true); } }); return Promise.resolve(); },
      put: function (c, o) { return s.commit([{ t: 'put', c: c, o: o }]); }, del: function (c, id) { return s.commit([{ t: 'del', c: c, id: id }]); },
      setSettings: function (x) { D.settings = x; if (cs) cs(Object.assign({}, x)); setTimeout(emit, 0); return Promise.resolve(); } };
    return (stores[bookId] = s);
  }
  window.AcctCloud = {
    on: true, init: function () { setTimeout(emit, 0); return Promise.resolve(true); }, listen: function (f) { heard.push(f); },
    known: function () { return true; }, booksKnown: function () { return true; }, error: function () { return null; },
    user: function () { return { uid: uid, photo: '', name: 'Alvis Lim', email: 'alvis.lim@example.com' }; },
    books: list, multi: function () { return true; },
    createBook: function (name) { var id = uid + '~new' + Date.now().toString(36).slice(-5); data[id] = { projects: [], parties: [], docs: [], pays: [], log: [], rems: [], quotes: [], settings: { company: name, currency: 'RM' } }; var l = list; list = function () { var x = l(); x.splice(3, 0, { id: id, mine: true, first: false, name: data[id].settings.company, codes: {}, viewers: [], v2: true, hidden: false, created: 9, settings: data[id].settings }); return x; }; window.AcctCloud.books = list; return Promise.resolve(id); },
    peek: function (id) { var D = data[id]; return new Promise(function (ok) { setTimeout(function () { ok({ projects: D.projects, parties: D.parties, docs: D.docs, pays: D.pays, rems: D.rems, quotes: D.quotes, settings: D.settings }); }, 150); }); },
    push: { state: function () { return 'off'; }, start: function () {}, enable: function () { return Promise.resolve('off'); }, disable: function () { return Promise.resolve('off'); }, lang: function () {} },
    dropBook: function (id) { var D = data[id]; return new Promise(function (ok, no) { setTimeout(function () { if (!D || id === uid) return no({ code: 'refused' }); if (['projects', 'parties', 'docs', 'pays', 'log', 'rems', 'quotes'].some(function (c) { return (D[c] || []).length; })) return no({ code: 'has-records' }); delete data[id]; emit(); ok(id); }, +q.get('dropwait') || 300); }); },
    signIn: function () { return Promise.resolve(true); }, signOut: function () { return Promise.resolve(); }, createOwn: function () { return Promise.resolve(uid); },
    groupCode: function (gid) { var id = (function () { try { return localStorage.getItem('acct.book') || uid; } catch (e) { return uid; } })(); if (!data[id] || id === J) id = uid; var m = madeCodes[id] || (madeCodes[id] = {}); var have = Object.keys(m).filter(function (k) { return m[k] === gid; })[0]; if (have) return Promise.resolve(have); m['ABC234'] = gid; return new Promise(function (ok) { setTimeout(function () { emit(); ok('ABC234'); }, 60); }); }, dropGroup: function () { return Promise.resolve(); }, join: function () { return Promise.reject({ code: 'bad-code' }); }, drop: function () { return Promise.resolve(); }, setCosts: function () { return Promise.resolve(); },
    setSwitches: function (who, sw) { if (who === V1.uid) ['claims', 'ret', 'costs', 'profit'].forEach(function (k) { V1[k] = !!sw[k]; }); setTimeout(emit, 0); return Promise.resolve(); },
    alive: function () { return Promise.resolve((window.__stub && window.__stub.alive) || { ok: true, how: 'hit' }); },
    openStore: openStore, okCode: function (c) { return /^[A-Z0-9]{6,12}$/.test(c || ''); }
  };
})();
