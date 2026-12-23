// test books of a given size: projects, suppliers, claims, bills, money in and out, and the history lines they leave
function gen(nP, nV, claimsPer, billsPer, groups) {
  const D = (n) => { const d = new Date(Date.UTC(2026, 11, 23) + n * 864e5); return d.toISOString().slice(0, 10); };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out = { projects: [], parties: [], docs: [], pays: [], log: [], rems: [], quotes: [], settings: { company: 'Perf Test Sdn Bhd', currency: 'RM', groups: [] } };
  for (let g = 0; g < groups; g++) out.settings.groups.push({ id: 'g' + g, name: 'Boss ' + (g + 1) });
  const t0 = Date.now() - 400 * 864e5; let k = 0;
  const add = (coll, o) => { o.createdAt = o.updatedAt = t0 + (k++) * 1000; out[coll].push(o); out.log.push({ id: 'h' + k, at: o.createdAt, by: '', act: 'add', coll, rid: o.id, kind: coll, snap: o, names: {} }); };
  for (let v = 0; v < nV; v++) add('parties', { id: 'v' + v, name: (v % 3 ? 'Supplier ' : 'Contractor ') + v + ' Sdn Bhd', kind: v % 3 ? 'supplier' : 'contractor', phone: '', termDays: 30, note: '' });
  for (let p = 0; p < nP; p++) {
    const start = -Math.floor(rnd() * 1500) - 30, gi = groups ? [ 'g' + (p % groups) ].concat(p % 4 === 0 && groups > 1 ? ['g' + ((p + 1) % groups)] : []) : [];
    add('projects', { id: 'p' + p, name: 'Project ' + p + ' Taman ' + ['Maju', 'Jaya', 'Indah', 'Sentosa'][p % 4], client: 'Client ' + (p % 17), contract: 200000 + Math.floor(rnd() * 2e6), startDate: D(start), retPct: 10, retCapPct: 5, cpcDate: p % 3 ? '' : D(start + 300), dlpMonths: 12, halfAtCpc: true, relPct: 50, termDays: 30, sharePct: 5, note: '', status: p % 5 ? 'active' : 'done', groupIds: gi });
    for (let c = 0; c < claimsPer; c++) { const day = start + 20 + c * 25; if (day > 0) break; const amt = 20000 + Math.floor(rnd() * 80000);
      add('docs', { id: 'c' + p + '_' + c, type: 'claim', projectId: 'p' + p, partyId: '', date: D(day), ref: 'Claim ' + (c + 1), desc: 'Progress claim ' + (c + 1), amount: amt, retention: Math.round(amt * 0.1), dueDate: D(day + 30) });
      if (rnd() < 0.85) add('pays', { id: 'r' + p + '_' + c, dir: 'in', kind: 'claim', projectId: 'p' + p, partyId: '', docId: 'c' + p + '_' + c, date: D(day + 25), amount: Math.round(amt * 0.9), cat: '', note: '' }); }
    for (let b = 0; b < billsPer; b++) { const day = start + 10 + b * 12; if (day > 0) break; const amt = 1000 + Math.floor(rnd() * 30000), v = 'v' + Math.floor(rnd() * nV);
      add('docs', { id: 'b' + p + '_' + b, type: 'bill', projectId: 'p' + p, partyId: v, date: D(day), ref: 'INV-' + p + '-' + b, desc: 'Material ' + b, amount: amt, retention: 0, dueDate: D(day + 30), cat: b % 2 ? 'material' : 'subcon' });
      if (rnd() < 0.8) add('pays', { id: 'o' + p + '_' + b, dir: 'out', kind: 'bill', projectId: 'p' + p, partyId: v, docId: 'b' + p + '_' + b, date: D(day + 28), amount: amt, cat: '', note: '' }); }
  }
  return out;
}
const SIZES = { small: [6, 20, 6, 15, 2], year: [30, 80, 14, 40, 6], five: [150, 300, 14, 40, 12] };
if (typeof module !== 'undefined') module.exports = { gen, SIZES };
if (typeof window !== 'undefined') { window.genBooks = gen; window.SIZES = SIZES; }
