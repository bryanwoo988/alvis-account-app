/* Who gets which phone notification, and what it says. No Firebase wiring here (index.js does that), so this file
   can be tested by itself against the local emulator with a stand-in for the sender. */
module.exports = ({ db, FieldValue, getMessaging, K, I18N }) => {
  const LANGS = ['zh', 'en', 'ms'];
  function t(lang, key) {
    let s = (I18N[lang] || I18N.en)[key]; if (s === undefined) s = I18N.en[key]; if (s === undefined) return key;
    for (let i = 2; i < arguments.length; i++) s = s.split('{' + (i - 2) + '}').join(String(arguments[i] == null ? '' : arguments[i]));
    return s;
  }
  const company = b => String((b.settings && b.settings.company) || b.name || 'Accounting App').slice(0, 60);
  const on = (b, kind) => !(b.settings && b.settings.notify && b.settings.notify[kind] === false);
  const clip = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

  /* send one person a notification on every phone they switched on, in their own language; forget phones that are gone */
  async function sendTo(uid, make) {
    const ref = db.collection('users').doc(uid), snap = await ref.get(), u = snap.exists ? snap.data() : null;
    const tokens = u && Array.isArray(u.pushTokens) ? u.pushTokens.filter(x => typeof x === 'string' && x).slice(-10) : [];
    if (!tokens.length) return 0;
    const m = make(LANGS.includes(u.lang) ? u.lang : 'en');
    const r = await getMessaging().sendEachForMulticast({ tokens,
      data: { title: clip(m.title, 80), body: clip(m.body, 240), url: m.url || './', tag: m.tag || '' },
      webpush: { headers: { Urgency: 'high', TTL: '86400' } } });
    const dead = tokens.filter((tk, i) => !r.responses[i].success && /registration-token-not-registered|invalid-registration-token|invalid-argument/.test((r.responses[i].error || {}).code || ''));
    if (dead.length) await ref.update({ pushTokens: FieldValue.arrayRemove(...dead) }).catch(() => {});
    return r.successCount;
  }
  const hasPhone = async uid => { const s = await db.collection('users').doc(uid).get(); return s.exists && Array.isArray(s.data().pushTokens) && s.data().pushTokens.length > 0; };

  /* the same words the app's history uses for an entry: "Claim · Claim 3", "Bill · Ah Seng · INV-9" */
  function what(lang, l) {
    const s = l.snap || {}, n = l.names || {}; let d = '';
    if (l.coll === 'projects' || l.coll === 'parties') d = s.name;
    else if (l.kind === 'claim') d = s.ref;
    else if (l.kind === 'bill') d = [n.party, s.ref].filter(Boolean).join(' · ');
    else if (l.kind === 'receive') d = n.doc || '';
    else d = n.party || '';
    return t(lang, 'lg_k_' + l.kind) + (d ? ' · ' + d : '');
  }
  function moneyChange(lang, l) {
    const c = (l.ch || []).filter(x => x.f === 'amount' || x.f === 'contract' || x.f === 'retention')[0];
    return c ? ' (' + t(lang, 'lgf_' + c.f) + ' ' + K.fmtNum(K.num(c.a)) + ' → ' + K.fmtNum(K.num(c.b)) + ')' : '';
  }

  /* An entry was edited or deleted after its ten minutes. Only the owner can write, so the owner knows already:
     this goes to the people invited to view. A backup file put in tells them once, not once for every entry. */
  async function onLog(bookId, l) {
    if (!l || (l.act !== 'edit' && l.act !== 'del') || l.demo) return 0;
    const bs = await db.collection('books').doc(bookId).get(); if (!bs.exists) return 0;
    const b = bs.data(); if (!on(b, 'changes')) return 0;
    const to = (b.viewers || []).filter(u => u !== l.by); if (!to.length) return 0;
    if (l.via === 'import') {
      const sref = db.collection('pushState').doc(bookId);
      const first = await db.runTransaction(async tx => {
        const s = await tx.get(sref), last = (s.exists && s.data().importAt) || 0;
        if (Date.now() - last < 10 * 60000) return false;
        tx.set(sref, { importAt: Date.now() }, { merge: true }); return true;
      });
      if (!first) return 0;
    }
    let sent = 0;
    for (const uid of to) {
      sent += await sendTo(uid, lang => {
        const who = l.byName || t(lang, 'cl_someone');
        const body = l.via === 'import' ? t(lang, 'pn_import', who) : t(lang, l.act === 'del' ? 'pn_del' : 'pn_edit', who, what(lang, l)) + (l.act === 'edit' ? moneyChange(lang, l) : '');
        return { title: company(b), body, url: './#ledger', tag: 'changes' };
      });
    }
    return sent;
  }

  /* someone joined with the invitation code: tell the owner */
  async function onBook(bookId, before, after) {
    if (!before || !after) return 0;
    const was = before.viewers || [], added = (after.viewers || []).filter(u => !was.includes(u));
    if (!added.length || !on(after, 'viewer')) return 0;
    const info = after.memberInfo || {};
    return sendTo(after.owner || bookId, lang => ({ title: company(after),
      body: t(lang, 'fo_viewer', added.map(u => (info[u] && (info[u].name || info[u].email)) || t(lang, 'cl_someone')).join(', ')), url: './', tag: 'viewer' }));
  }

  /* what is due today or overdue, worded as on the app's Overview. key: stays the same from one morning to the next */
  function dueItems(b, S, today) {
    const C = K.compute(S, today), out = [];
    C.follow.forEach(o => {
      if (!(o.days >= 0) || !on(b, o.kind)) return;
      out.push({ key: o.kind + ':' + (o.docId || o.projectId) + (o.part ? ':' + o.part : ''),
        title: lang => o.kind === 'trigger' ? t(lang, 'fo_trigger', o.who) : o.kind === 'claim' ? t(lang, 'fo_claim', o.who || t(lang, 'client'), o.ref || 'Claim')
          : o.kind === 'bill' ? t(lang, 'fo_bill', o.who || '', o.ref || '').trim() : t(lang, o.part === 'cpc' ? 'fo_ret_half' : 'fo_ret') + (o.projectName ? ' · ' + o.projectName : '') });
    });
    if (on(b, 'rem')) (S.rems || []).forEach(r => { if (r.date && r.date <= today) out.push({ key: 'rem:' + r.id + ':' + r.date, title: () => String(r.title || '') }); });
    return out;
  }
  async function dailyBook(bookId, b, today) {
    const owner = b.owner || bookId;
    if (!(await hasPhone(owner))) return 0;   // nobody to tell: do not read the books at all
    const ref = db.collection('books').doc(bookId), S = { settings: b.settings || {} };
    for (const c of ['projects', 'parties', 'docs', 'pays', 'rems']) S[c] = (await ref.collection(c).get()).docs.map(d => d.data()).filter(o => o && !o.gone);
    const items = dueItems(b, S, today), keys = items.map(i => i.key).sort();
    const sref = db.collection('pushState').doc(bookId), ss = await sref.get(), seen = (ss.exists && ss.data().seen) || [];
    const fresh = items.filter(i => !seen.includes(i.key));
    if (keys.join('|') !== seen.slice().sort().join('|')) await sref.set({ seen: keys, at: Date.now() }, { merge: true });
    if (!fresh.length) return 0;
    return sendTo(owner, lang => ({ title: company(b), url: './#overview', tag: 'due',
      body: fresh.length === 1 ? fresh[0].title(lang) : t(lang, 'pn_due_n', fresh.length) + (lang === 'zh' ? '' : ' ') + fresh.slice(0, 3).map(i => i.title(lang)).join('; ') + (fresh.length > 3 ? ' …' : '') }));
  }
  /* every morning: each owner hears once about what became due since the last morning */
  async function daily(today) {
    today = today || K.todayISO();
    const books = await db.collection('books').get(); let sent = 0;
    for (const d of books.docs) { try { sent += await dailyBook(d.id, d.data(), today); } catch (e) { console.error('morning', d.id.slice(0, 6), e && e.message); } }
    console.log('morning', JSON.stringify({ books: books.size, sent }));
    return sent;
  }
  return { onLog, onBook, daily, dueItems, sendTo };
};
