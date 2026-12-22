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
  /* One person may keep several companies' books: the first under their own id, further ones under "<their id>~<short id>".
     Every notification carries its company's name as the title, and opens that company's books (?book=). */
  const ownerOf = bookId => String(bookId || '').split('~')[0];
  const open = (bookId, hash) => './?book=' + encodeURIComponent(bookId) + '#' + hash;
  const hidden = (bookId, b) => !!(b.settings && b.settings.hidden === true);   // a company its owner put away (the first one too)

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

  /* Who may hear about a history line: exactly the people the cloud rules let read that line.
     A claim: everyone invited to one of its project's groups, with claims on (on unless the owner switched it off).
     Money received: the same, with retention on instead when it is retention paid back. A bill or a payment out: those
     the owner switched costs on for. Anything else (projects, suppliers, tenders): nobody but the owner.
     The groups are read from the project's safe copy (vp), the same place the rules read them. */
  function swOf(a) { a = a || {}; return { claims: a.claims !== false, ret: a.ret !== false, costs: a.costs === true }; }
  function mayHear(kind, snapKind, a) {
    const s = swOf(a);
    if (kind === 'claim') return s.claims;
    if (kind === 'receive') return (s.claims && s.ret) || (s.claims && (snapKind === 'claim' || snapKind === 'other')) || (s.ret && snapKind === 'retention');
    if (kind === 'bill' || kind === 'pay') return s.costs;
    return false;
  }
  async function audience(bookId, l) {
    if (!['claim', 'receive', 'bill', 'pay'].includes(l.kind)) return [];
    const pid = l.snap && l.snap.projectId; if (!pid || typeof pid !== 'string') return [];
    const ref = db.collection('books').doc(bookId), vp = await ref.collection('vp').doc(pid).get(), v = vp.exists ? vp.data() : {};
    const gs = (Array.isArray(v.gs) ? v.gs : (v.g ? [v.g] : [])).filter(g => typeof g === 'string' && g);
    if (!gs.length) return [];
    const acc = await ref.collection('access').get(), sk = String((l.snap && l.snap.kind) || '');
    return acc.docs.filter(d => { const a = d.data() || {}; return d.id !== l.by && d.id !== ownerOf(bookId) && Array.isArray(a.groups) && a.groups.some(g => gs.includes(g)) && mayHear(l.kind, sk, a); }).map(d => d.id);
  }

  /* An entry was edited or deleted after its ten minutes. Only the owner can write, so the owner knows already:
     this goes to the people invited to view that entry. A backup file put in tells each of them once, not once for every entry. */
  async function onLog(bookId, l) {
    if (!l || (l.act !== 'edit' && l.act !== 'del') || l.demo) return 0;
    const bs = await db.collection('books').doc(bookId).get(); if (!bs.exists) return 0;
    const b = bs.data(); if (!on(b, 'changes')) return 0;
    let to = await audience(bookId, l); if (!to.length) return 0;
    if (l.via === 'import') {
      const sref = db.collection('pushState').doc(bookId), now = Date.now();
      to = await db.runTransaction(async tx => {
        const s = await tx.get(sref), by = (s.exists && s.data().importBy) || {}, first = to.filter(u => !(now - (by[u] || 0) < 10 * 60000));
        if (first.length) { const next = {}; Object.keys(by).forEach(u => { if (now - by[u] < 10 * 60000) next[u] = by[u]; }); first.forEach(u => { next[u] = now; }); tx.set(sref, { importBy: next }, { merge: true }); }
        return first;
      });
      if (!to.length) return 0;
    }
    let sent = 0;
    for (const uid of to) {
      sent += await sendTo(uid, lang => {
        const who = l.byName || t(lang, 'cl_someone');
        /* an edit says who and what, not the figure: more edits inside the next ten minutes are folded into the same
           line (and tell nobody again), so the first figure may not be the last. The app's history shows from what to what. */
        const body = l.via === 'import' ? t(lang, 'pn_import', who) : t(lang, l.act === 'del' ? 'pn_del' : 'pn_edit', who, what(lang, l));
        return { title: company(b), body, url: open(bookId, 'ledger'), tag: 'changes' };
      });
    }
    return sent;
  }

  /* From before groups: someone was added to the books' own viewer list. The cloud rules no longer let that happen
     (people are invited to a group, see onAccess), so this finds nothing. It stays so the function that calls it
     can stay deployed as it is. */
  async function onBook(bookId, before, after) {
    if (after && after.dropAsked && !(before && before.dropAsked === after.dropAsked)) return dropEmpty(bookId, after.dropAsked);
    if (!before || !after) return 0;
    const was = before.viewers || [], added = (after.viewers || []).filter(u => !was.includes(u));
    if (!added.length || !on(after, 'viewer')) return 0;
    const info = after.memberInfo || {};
    return sendTo(ownerOf(bookId), lang => ({ title: company(after),
      body: t(lang, 'fo_viewer', added.map(u => (info[u] && (info[u].name || info[u].email)) || t(lang, 'cl_someone')).join(', ')), url: open(bookId, 'overview'), tag: 'viewer' }));
  }

  /* The owner asked to delete a company: the app put dropAsked on its document. The app cannot delete one itself, the
     rules refuse. Here, and only here, a company is removed, and only an empty one: a document in any collection under it
     keeps it, other than who was invited (access), what they may see (vp) and the name shown to them (pub), which go
     with it. The first company of an account always stays. A company that stays gets dropNo with the reason, and the app says so. */
  const DROP_WITH = ['access', 'vp', 'pub', 'vn'];   // vn: the names invited people may read; the real ones (parties) are looked at like everything else
  async function dropEmpty(bookId, asked) {
    const ref = db.collection('books').doc(bookId);
    const now = await ref.get(); if (!now.exists || now.data().dropAsked !== asked) return 0;   // taken back, or already answered
    const keep = why => ref.update({ dropAsked: FieldValue.delete(), dropNo: { at: Date.now(), why } }).then(() => 0);
    if (!bookId.includes('~') || bookId === ownerOf(bookId)) return keep('first');
    const filled = async () => { for (const c of await ref.listCollections()) { if (!DROP_WITH.includes(c.id) && !(await c.limit(1).get()).empty) return true; } return false; };
    if (await filled()) return keep('records');
    for (const code of Object.keys(now.data().groupCodes || {})) {
      const d = db.collection('codes').doc(code), s = await d.get(); if (s.exists && s.data().bookId === bookId) await d.delete();
    }
    for (const name of DROP_WITH) { const s = await ref.collection(name).get(); for (const d of s.docs) await d.ref.delete(); }
    if (await filled()) return keep('records');   // looked again right before: nothing came in meanwhile
    await ref.delete(); return 1;
  }

  /* someone entered a group's invitation code (their access document appears, or gains a group): tell the owner who, and which group */
  async function onAccess(bookId, who, before, after) {
    if (!after || who === ownerOf(bookId)) return 0;
    const was = (before && Array.isArray(before.groups) && before.groups) || [], added = (Array.isArray(after.groups) ? after.groups : []).filter(g => !was.includes(g));
    if (!added.length) return 0;
    const bs = await db.collection('books').doc(bookId).get(); if (!bs.exists) return 0;
    const b = bs.data(); if (!on(b, 'viewer')) return 0;
    const names = {}; ((b.settings && b.settings.groups) || []).forEach(g => { if (g && g.id) names[g.id] = String(g.name || ''); });
    const groups = added.map(g => names[g]).filter(Boolean).join(', ');
    return sendTo(ownerOf(bookId), lang => ({ title: company(b), url: open(bookId, 'projects'), tag: 'viewer',
      body: groups ? t(lang, 'pn_joined', clip(after.name || after.email || t(lang, 'cl_someone'), 60), clip(groups, 80)) : t(lang, 'fo_viewer', clip(after.name || after.email || t(lang, 'cl_someone'), 60)) }));
  }

  /* what is due today or overdue, worded as on the app's Overview. key: stays the same from one morning to the next */
  function dueItems(b, S, today) {
    const C = K.compute(S, today), out = [];
    C.follow.forEach(o => {
      if (!(o.days >= 0) || !on(b, o.kind)) return;
      out.push({ key: o.kind + ':' + (o.docId || o.projectId) + (o.part ? ':' + o.part : ''), pid: o.projectId || '',
        title: lang => o.kind === 'trigger' ? t(lang, 'fo_trigger', o.who) : o.kind === 'claim' ? t(lang, 'fo_claim', o.who || t(lang, 'client'), o.ref || 'Claim')
          : o.kind === 'bill' ? t(lang, 'fo_bill', o.who || '', o.ref || '').trim() : t(lang, o.part === 'cpc' ? 'fo_ret_half' : 'fo_ret') + (o.projectName ? ' · ' + o.projectName : '') });
    });
    if (on(b, 'rem')) (S.rems || []).forEach(r => { if (!r.q && r.date && r.date <= today) out.push({ key: 'rem:' + r.id + ':' + r.date, title: () => String(r.title || '') }); });
    /* a tender whose follow-up day has come: once for each follow-up date, so pushing it a week on tells again then */
    if (on(b, 'tender')) (S.quotes || []).forEach(q => { if (q.status === 'open' && q.date && q.date <= today) out.push({ key: 'tender:' + q.id + ':' + q.date, title: lang => t(lang, 'fo_tender', String(q.name || '')) }); });
    return out;
  }
  /* one company's books: what became due since the last morning (and remember what has been told) */
  async function dueBook(bookId, b, today) {
    const owner = ownerOf(bookId);
    if (hidden(bookId, b) || !(await hasPhone(owner))) return null;   // put away, or nobody to tell: do not read the books at all
    const ref = db.collection('books').doc(bookId), S = { settings: b.settings || {} };
    for (const c of ['projects', 'parties', 'docs', 'pays', 'rems']) S[c] = (await ref.collection(c).get()).docs.map(d => d.data()).filter(o => o && !o.gone);
    S.quotes = S.rems.filter(o => o.q); S.rems = S.rems.filter(o => !o.q);   // tenders are kept with the reminders, marked q
    const items = dueItems(b, S, today), keys = items.map(i => i.key).sort();
    const sref = db.collection('pushState').doc(bookId), ss = await sref.get(), seen = (ss.exists && ss.data().seen) || [];
    const fresh = items.filter(i => !seen.includes(i.key));
    if (keys.join('|') !== seen.slice().sort().join('|')) await sref.set({ seen: keys, at: Date.now() }, { merge: true });
    return fresh.length ? { owner, bookId, b, fresh } : null;
  }
  /* Every morning each owner hears once about what became due since the last morning, in one notification:
     from one company, it is titled with that company and opens it (straight at the project when it is one thing);
     from several companies, it says how many things in how many companies, and opens the list of companies. */
  async function daily(today) {
    today = today || K.todayISO();
    const books = await db.collection('books').get(), per = {}; let sent = 0;
    for (const d of books.docs) {
      try { const r = await dueBook(d.id, d.data(), today); if (r) (per[r.owner] = per[r.owner] || []).push(r); }
      catch (e) { console.error('morning', d.id.slice(0, 6), e && e.message); }
    }
    for (const owner of Object.keys(per)) {
      const list = per[owner];
      try {
        if (list.length === 1) {
          const r = list[0], f = r.fresh;
          sent += await sendTo(owner, lang => ({ title: company(r.b), url: open(r.bookId, f.length === 1 && f[0].pid ? 'p-' + f[0].pid : 'overview'), tag: 'due',
            body: f.length === 1 ? f[0].title(lang) : t(lang, 'pn_due_n', f.length) + (lang === 'zh' ? '' : ' ') + f.slice(0, 3).map(i => i.title(lang)).join('; ') + (f.length > 3 ? ' …' : '') }));
        } else {
          const n = list.reduce((a, r) => a + r.fresh.length, 0);
          sent += await sendTo(owner, lang => ({ title: t(lang, 'app_name'), url: './?books=1#overview', tag: 'due',
            body: t(lang, 'pn_books', list.length, n) + (lang === 'zh' ? '：' : ': ') + list.map(r => clip(company(r.b), 40) + ' ' + r.fresh.length).join(lang === 'zh' ? '，' : ', ') }));
        }
      } catch (e) { console.error('morning send', owner.slice(0, 6), e && e.message); }
    }
    console.log('morning', JSON.stringify({ books: books.size, sent }));
    return sent;
  }
  return { onLog, onBook, onAccess, audience, daily, dueItems, sendTo };
};
