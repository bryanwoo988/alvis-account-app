/* Sign-in and books kept in the cloud, done the way Map Notes does it: Google sign-in, the data in Firestore,
   and an invitation code for other people. Nothing in this file runs unless config.js holds a Firebase web config,
   so without one the app is exactly the local app it was.

   What is where (see firestore.rules for who may do what):
     books/{ownerUid}                      the company's books: name, owner, invitation code, settings. Only the owner reads it.
     books/{ownerUid}~{shortId}            one more company of the same owner, kept the same way (as many as they add)
     books/{ownerUid}/projects|parties|docs|pays/{id}   the entries
     books/{ownerUid}/log/{id}             the history: lines are only added
     books/{ownerUid}/rems/{id}            the owner's reminders, and tenders (those carry q: 1)
     books/{ownerUid}/access/{uid}         one per invited person: which groups they joined, and whether costs too
     books/{ownerUid}/vp/{projectId}       a copy of each project without the owner-only fields, with its group (g)
     books/{ownerUid}/vn/{partyId}         the name and kind of each supplier and contractor, and nothing else about them
     books/{ownerUid}/pub/info             the company name and currency, for invited people
     codes/{code}                          a group's invitation code -> whose books, which group
     users/{uid}                           your own profile, and the books you joined

   Projects are put into groups (the list of groups is in the settings; a project carries groupId). Each group has
   its own invitation code. An invited person never reads the books document, the projects themselves, the
   suppliers (only their names, with costs on), the reminders or the tenders. They read their own access document, and from it only the claims and
   money received (and their history) of the projects in their groups. Bills and payments too, when the owner
   switched costs on for them. */
(function () {
  var CFG = window.FIREBASE_CONFIG || null;
  var BOOKS = ['projects', 'parties', 'docs', 'pays'], ALL = BOOKS.concat(['log', 'rems']), APPC = ALL.concat(['quotes']);
  var CL = { user: null, known: false, booksKnown: false, books: [], error: null, loading: null, auth: null, db: null, unsubs: [] };
  var heard = [];
  function emit() { heard.slice().forEach(function (f) { try { f(); } catch (e) { /* a listener's own problem */ } }); }
  var loaded = {};
  function loadScript(src) { return loaded[src] || (loaded[src] = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = function (e) { delete loaded[src]; no(e); }; document.head.appendChild(s); })); }
  var CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no 0/O/1/I, so a code read out loud is not mistyped
  function genCode() { var a = new Uint8Array(6); (window.crypto || window.msCrypto).getRandomValues(a); return Array.prototype.map.call(a, function (b) { return CODE_ABC[b % CODE_ABC.length]; }).join(''); }
  function okCode(c) { return /^[A-Z0-9]{6,12}$/.test(c || ''); }
  /* what the old "joinCode" field of the books document now holds: a long random value nobody is ever shown and no
     code points to. (Under the rules from before groups, an empty value there would have let anyone in.) */
  function secret() { var a = new Uint8Array(24); (window.crypto || window.msCrypto).getRandomValues(a); return Array.prototype.map.call(a, function (b) { return CODE_ABC[b % CODE_ABC.length]; }).join(''); }
  function FV() { return firebase.firestore.FieldValue; }
  function me() { var u = CL.user || {}; return { name: u.displayName || (u.email || '').split('@')[0] || '', email: u.email || '' }; }
  function bookRef(id) { return CL.db.collection('books').doc(id); }
  /* whose books: the first books of a person are under their own id, further ones under "<their id>~<short id>" */
  function ownerOf(id) { return String(id || '').split('~')[0]; }
  function isMine(id) { return !!CL.user && !!id && ownerOf(id) === CL.user.uid; }
  function shortId() { var a = new Uint8Array(8); (window.crypto || window.msCrypto).getRandomValues(a); return Array.prototype.map.call(a, function (b) { return 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(b % 36); }).join(''); }
  function myDoc() { return CL.db.collection('users').doc(CL.user.uid); }
  function denied(e) { return /permission/.test((e && e.code) || ''); }

  function init() {
    if (!CFG) return Promise.resolve(false);
    if (CL.loading) return CL.loading;
    CL.loading = Promise.all(['app', 'auth', 'firestore'].map(function (f) { return loadScript('vendor/firebase-' + f + '-compat.js'); })).then(function () {
      firebase.initializeApp(CFG); CL.auth = firebase.auth(); CL.db = firebase.firestore();
      if (CFG.emulatorHost) {   // local testing only
        CL.auth.useEmulator('http://' + CFG.emulatorHost + ':9099', { disableWarnings: true });
        CL.db.settings({ experimentalForceLongPolling: true, experimentalAutoDetectLongPolling: false, merge: true }); CL.db.useEmulator(CFG.emulatorHost, 8080);
        return null;
      }
      return CL.db.enablePersistence({ synchronizeTabs: true }).catch(function () { /* private mode, or an old browser: works online only */ });
    }).then(function () {
      CL.auth.getRedirectResult().catch(function () { /* nothing to pick up */ });
      CL.auth.onAuthStateChanged(function (u) { CL.user = u; CL.known = true; watchBooks(); emit(); if (u) setTimeout(push.start, 3000); });
      return true;
    }).catch(function (e) { CL.error = e; CL.known = true; emit(); return false; });
    return CL.loading;
  }
  /* The books this person owns, and the ones they were invited to.
     Mine: the books document under my own id, and the list of people I invited (books/me/access). And any further
     companies I added: asked for as "the books whose owner is me". Cloud rules from before several books refuse
     that question; then there is just the first, and adding another is not offered (CL.multi stays false).
     Theirs: my profile lists the books I joined; for each I read my own access document and the company's name. */
  function watchBooks() {
    CL.unsubs.forEach(function (u) { u(); }); CL.unsubs = [];
    CL.books = []; CL.booksKnown = false; CL.multi = null; CL.cur = '';
    if (!CL.user) return;
    var uid = CL.user.uid, own = null, ownKnown = false, people = [], v2 = null, joined = [], joinedKnown = false, theirs = {}, tidied = false, extras = {}, extrasOn = false;
    /* the name is the one in the settings; the name the document was made with only stands in until the settings have one (a name that was cleared stays cleared) */
    function entry(id, b, ppl, isV2) { var st = b.settings || {}; return { id: id, mine: true, first: id === uid, name: String(typeof st.company === 'string' ? st.company : (b.name || '')), codes: Object.assign({}, b.groupCodes || {}), viewers: ppl.slice(), v2: isV2, hidden: st.hidden === true, created: +b.created || 0, settings: st, dropNo: (b.dropNo && +b.dropNo.at) || 0 }; }
    function peopleOf(snap) { var l = []; snap.forEach(function (d) { var a = d.data(); l.push(Object.assign({ uid: d.id, name: String(a.name || ''), email: String(a.email || ''), joined: +a.joined || 0, groups: Array.isArray(a.groups) ? a.groups.slice() : [] }, swOf(a))); }); l.sort(function (a, b) { return a.joined - b.joined; }); return l; }
    function build() {
      if (!ownKnown || !joinedKnown || (own && CL.multi === null)) return;
      if (joined.some(function (id) { return !theirs[id] || !theirs[id].known; })) return;
      var list = [];
      if (own) list.push(entry(uid, own, people, v2));
      /* more companies only once the cloud has said this account may keep them (CL.multi): a copy of one that this device
         happens to hold does not count, or a company the cloud will not open could end up in the list */
      if (own && CL.multi === true) Object.keys(extras).forEach(function (id) { if (extras[id].data) list.push(entry(id, extras[id].data, extras[id].people, true)); });
      joined.forEach(function (id) { var t = theirs[id]; if (t && t.acc) list.push({ id: id, mine: false, name: String((t.pub && t.pub.company) || ''), lim: Object.assign({ groups: (t.acc.groups || []).slice() }, swOf(t.acc)) }); });
      list.sort(function (a, b) { return (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || (a.mine ? (b.first ? 1 : 0) - (a.first ? 1 : 0) || a.created - b.created || (a.id < b.id ? -1 : 1) : (a.name < b.name ? -1 : 1)); });
      CL.books = list; CL.booksKnown = true; CL.error = null; emit();
    }
    function fail(e) { CL.error = e; ownKnown = joinedKnown = true; if (CL.multi === null) CL.multi = false; CL.booksKnown = true; emit(); }
    /* Before version 1.10 there was one invitation code for everything, and whoever used it was written into the
       books document and could read all of it. Nobody keeps that: the owner's app takes them out and ends that
       code. They come back in with a group's code. */
    function tidy() {
      if (tidied || !own) return;
      var extra = (own.members || []).filter(function (m) { return m !== uid; });
      if (!extra.length && !(own.viewers || []).length && String(own.joinCode || '').length >= 20) return;
      tidied = true; var info = {}; info[uid] = (own.memberInfo || {})[uid] || Object.assign({ role: 'owner', joined: Date.now() }, me());
      var b = CL.db.batch(); b.update(bookRef(uid), { members: [uid], viewers: [], memberInfo: info, joinCode: secret() });
      if (okCode(own.joinCode)) b.delete(CL.db.collection('codes').doc(own.joinCode));
      b.commit().catch(function () { tidied = false; });
    }
    var peopleOn = false;
    function watchPeople() {
      if (peopleOn) return; peopleOn = true;
      CL.unsubs.push(bookRef(uid).collection('access').onSnapshot(function (snap) { people = peopleOf(snap); v2 = true; build(); },
        function () { v2 = false; people = []; build(); }));   // refused: the cloud rules are still the old ones
    }
    function watchExtras() {
      if (extrasOn) return; extrasOn = true;
      var wait = null;
      CL.unsubs.push(CL.db.collection('books').where('owner', '==', uid).onSnapshot({ includeMetadataChanges: true }, function (snap) {
        var seen = {};
        snap.forEach(function (d) {
          if (d.id === uid || ownerOf(d.id) !== uid) return;
          seen[d.id] = 1; var e = extras[d.id] || (extras[d.id] = { data: null, people: [], off: null }); e.data = d.data();
          if (!e.off) e.off = bookRef(d.id).collection('access').onSnapshot(function (s) { e.people = peopleOf(s); build(); }, function () { e.people = []; build(); });
        });
        Object.keys(extras).forEach(function (id) { if (!seen[id]) { if (extras[id].off) extras[id].off(); delete extras[id]; } });
        /* The first answer can come from what this device already holds, before the cloud has spoken: that may be
           only part of the list. The cloud's own answer settles it. With no connection, what the device holds is
           taken after a moment, but only on a device where the cloud has answered this question before. */
        if (!snap.metadata.fromCache) { clearTimeout(wait); CL.multi = true; ls('acct.multi', uid); build(); }
        else if (CL.multi !== null) build();
        else if (!wait) wait = setTimeout(function () { if (CL.multi === null) { CL.multi = ls('acct.multi') === uid; build(); } }, 2500);
      }, function () { clearTimeout(wait); CL.multi = false; build(); }));   // refused: the cloud rules do not know several books yet
      CL.unsubs.push(function () { clearTimeout(wait); });
      CL.unsubs.push(function () { Object.keys(extras).forEach(function (id) { if (extras[id].off) extras[id].off(); }); extras = {}; });
    }
    CL.unsubs.push(bookRef(uid).onSnapshot(function (d) {
      own = d.exists ? d.data() : null; ownKnown = true;
      if (own) { tidy(); watchPeople(); watchExtras(); } else if (CL.multi === null) CL.multi = false;
      build();
    }, fail));
    CL.unsubs.push(myDoc().onSnapshot(function (d) {
      var now = ((d.exists && d.data().joined) || []).filter(function (id) { return typeof id === 'string' && id && ownerOf(id) !== uid; }).slice(0, 20);
      Object.keys(theirs).forEach(function (id) { if (now.indexOf(id) < 0) { theirs[id].off.forEach(function (u) { u(); }); delete theirs[id]; } });
      now.forEach(function (id) {
        if (theirs[id]) return;
        var t = theirs[id] = { acc: null, pub: null, known: false, off: [], pubOn: false };
        t.off.push(bookRef(id).collection('access').doc(uid).onSnapshot({ includeMetadataChanges: true }, function (a) {
          if (a.metadata.hasPendingWrites) return;   // my own joining, not accepted by the server yet: nothing can be read before that
          t.acc = a.exists ? a.data() : null; t.known = true;
          if (!a.exists && !a.metadata.fromCache) myDoc().update({ joined: FV().arrayRemove(id) }).catch(function () { /* next time */ });   // the owner took me out
          if (a.exists && !t.pubOn) { t.pubOn = true; t.off.push(bookRef(id).collection('pub').doc('info').onSnapshot(function (p) { t.pub = p.exists ? p.data() : null; build(); }, function () { t.pubOn = false; })); }
          build();
        }, function () { t.acc = null; t.known = true; build(); }));
      });
      joined = now; joinedKnown = true; build();
    }, fail));
    CL.unsubs.push(function () { Object.keys(theirs).forEach(function (id) { theirs[id].off.forEach(function (u) { u(); }); }); theirs = {}; });
  }
  /* One sign-in at a time, in a pop-up window. The page-redirect way is only the fall-back: it does not work in an
     iPhone home-screen app. (Same as Map Notes.) */
  var signingIn = false;
  function signIn() {
    if (signingIn || !CL.auth) return Promise.resolve(false); signingIn = true;
    var prov = new firebase.auth.GoogleAuthProvider();
    return CL.auth.signInWithPopup(prov).then(function () { return true; }, function (e) {
      if (/popup-blocked|operation-not-supported/.test(e.code || '')) { CL.auth.signInWithRedirect(prov); return false; }
      if (/popup-closed-by-user|cancelled-popup-request/.test(e.code || '')) return false;
      throw e;
    }).finally(function () { signingIn = false; });
  }
  /* signing out also stops this phone's notifications for the account, so the next person on the phone gets none */
  function signOut() { if (!CL.auth) return Promise.resolve(); return push.disable().catch(function () { /* offline: sign out anyway */ }).then(function () { return CL.auth.signOut(); }); }

  /* my own company's books: one per account, under my own id */
  function createOwn(name) {
    var uid = CL.user.uid, info = {}; info[uid] = Object.assign({ role: 'owner', joined: Date.now() }, me());
    return bookRef(uid).set({ owner: uid, name: String(name || '').slice(0, 80), members: [uid], viewers: [], memberInfo: info, joinCode: secret(), groupCodes: {}, settings: {}, created: Date.now() }).then(function () { return uid; });
  }
  /* One more company in the same account, beside the first. It starts with the first one's notification switches,
     currency and look, so it behaves the same until changed; its entries, groups, codes and people are its own. */
  function createBook(name) {
    var uid = CL.user.uid, id = uid + '~' + shortId(), first = CL.books.filter(function (x) { return x.mine && x.first; })[0];
    if (!first || CL.multi !== true) return Promise.reject({ code: 'not-open' });
    if (CL.books.filter(function (x) { return x.mine; }).length >= 12) return Promise.reject({ code: 'too-many' });
    var info = {}, st = { company: String(name || '').trim().slice(0, 80) }; info[uid] = Object.assign({ role: 'owner', joined: Date.now() }, me());
    ['notify', 'currency', 'triggerAmount', 'theme', 'langPick'].forEach(function (k) { if (first.settings && first.settings[k] !== undefined) st[k] = JSON.parse(JSON.stringify(first.settings[k])); });
    return bookRef(id).set({ owner: uid, name: st.company, members: [uid], viewers: [], memberInfo: info, joinCode: secret(), groupCodes: {}, settings: st, created: Date.now() })
      .then(function () { return id; }, function (e) { throw denied(e) ? { code: 'not-open' } : e; });
  }
  /* Delete one of my further companies. The app cannot delete a company: the cloud rules refuse it, so that nothing a phone
     does can remove books. It asks, by a mark on the company's document; the server looks that there is nothing in the
     company at all, and only then removes it (functions/notify.js). Resolves when it is gone. Rejected with has-records when
     the server kept it, and with not-open when nothing answered (the server part is not there yet): the mark is taken back. */
  function dropBook(id) {
    var uid = CL.user && CL.user.uid;
    if (!uid || ownerOf(id) !== uid || id === uid) return Promise.reject({ code: 'refused' });
    var ref = bookRef(id), had = (CL.books.filter(function (x) { return x.id === id; })[0] || {}).dropNo || 0, asked = Date.now();
    return ref.update({ dropAsked: asked }).then(function () {
      return new Promise(function (ok, no) {
        var over = false, t = null, off = null;
        function end(f, v) { if (over) return; over = true; clearTimeout(t); if (off) off(); f(v); }
        off = ref.onSnapshot({ includeMetadataChanges: true }, function (d) {
          if (!d.exists) { if (!d.metadata.fromCache) end(ok, id); return; }
          var x = d.data(), n = (x.dropNo && +x.dropNo.at) || 0;
          if (!x.dropAsked && n && n !== had) end(no, { code: x.dropNo.why === 'records' ? 'has-records' : 'refused' });
        }, function (e) { end(no, e); });
        t = setTimeout(function () { ref.update({ dropAsked: FV().delete() }).catch(function () { /* gone meanwhile */ }); end(no, { code: 'not-open' }); }, 30000);
      });
    });
  }
  /* the books that are open, when they are mine: groups, codes and invited people are always those books' own */
  function mineNow() { return CL.books.filter(function (x) { return x.mine && x.id === CL.cur; })[0] || CL.books.filter(function (x) { return x.mine; })[0] || null; }
  function curId() { var m = mineNow(); return m ? m.id : CL.user.uid; }
  function codesOf(gid) { var m = mineNow(), c = (m && m.codes) || {}; return Object.keys(c).filter(function (k) { return c[k] === gid; }); }
  /* A group's invitation code. Made the first time it is asked for. fresh: a new one, and the old one stops working at once. */
  function groupCode(gid, fresh) {
    var uid = curId(), have = codesOf(gid);
    if (have.length && !fresh) return Promise.resolve(have[0]);
    var code = genCode(), b = CL.db.batch(), up = {}; up['groupCodes.' + code] = gid;
    have.forEach(function (c) { up['groupCodes.' + c] = FV().delete(); if (okCode(c)) b.delete(CL.db.collection('codes').doc(c)); });
    b.update(bookRef(uid), up); b.set(CL.db.collection('codes').doc(code), { bookId: uid, created: Date.now(), g: gid });
    return b.commit().then(function () { return code; });
  }
  /* a group is deleted: its code ends, and the people in it lose it (those in no other group are taken out) */
  function dropGroup(gid) {
    var uid = curId(), m = mineNow(), b = CL.db.batch(), up = {}, n = 0;
    codesOf(gid).forEach(function (c) { up['groupCodes.' + c] = FV().delete(); if (okCode(c)) b.delete(CL.db.collection('codes').doc(c)); n++; });
    if (n) b.update(bookRef(uid), up);
    ((m && m.viewers) || []).forEach(function (v) {
      if (v.groups.indexOf(gid) < 0) return; n++;
      var d = bookRef(uid).collection('access').doc(v.uid);
      if (v.groups.length <= 1) b.delete(d); else b.update(d, { groups: FV().arrayRemove(gid) });
    });
    return n ? b.commit() : Promise.resolve();
  }
  /* Someone with a group's code puts their name down for that group. */
  function join(code) {
    code = String(code || '').trim().toUpperCase();
    if (!okCode(code)) return Promise.reject({ code: 'bad-code' });
    var uid = CL.user.uid;
    return CL.db.collection('codes').doc(code).get().then(function (d) {
      if (!d.exists || !d.data().g) throw { code: 'bad-code' };
      var id = d.data().bookId, g = d.data().g; if (ownerOf(id) === uid) throw { code: 'own-code' };
      var mine = bookRef(id).collection('access').doc(uid);
      return mine.get().then(function (a) {
        var b = CL.db.batch(), old = a.exists && Array.isArray(a.data().groups) ? a.data().groups : [];
        if (!a.exists) b.set(mine, Object.assign({ joined: Date.now(), code: code, groups: [g], costs: false }, me()));
        else if (old.indexOf(g) < 0) b.update(mine, { groups: old.concat([g]), code: code });
        b.set(myDoc(), { joined: FV().arrayUnion(id) }, { merge: true });
        return b.commit();
      }).then(function () { return id; }, function (e) { throw denied(e) ? { code: 'not-open' } : e; });
    });
  }
  /* an invited person leaves, or the owner takes one out. gid: out of that one group only, when they are in others too */
  function drop(bookId, who, gid) {
    var b = CL.db.batch(), d = bookRef(bookId).collection('access').doc(who), m = CL.books.filter(function (x) { return x.mine && x.id === bookId; })[0];
    var v = m ? m.viewers.filter(function (x) { return x.uid === who; })[0] : null;
    if (gid && v && v.groups.length > 1) b.update(d, { groups: FV().arrayRemove(gid) }); else b.delete(d);
    if (who === CL.user.uid) b.set(myDoc(), { joined: FV().arrayRemove(bookId) }, { merge: true });
    return b.commit();
  }
  /* What the owner lets one invited person see, besides the projects themselves. Missing in their access document =
     as before these switches came: claims and retention on, costs off, profit as costs (the cloud rules read it so too). */
  var SW = ['claims', 'ret', 'costs', 'profit'];
  function swOf(a) { a = a || {}; return { claims: a.claims !== false, ret: a.ret !== false, costs: a.costs === true, profit: a.profit === undefined ? a.costs === true : a.profit === true }; }
  /* all four are written each time, so turning one on or off never moves another one along with it */
  function setSwitches(who, sw) { var o = {}; SW.forEach(function (k) { o[k] = !!(sw && sw[k]); }); return bookRef(curId()).collection('access').doc(who).update(o); }
  function setCosts(who, on) { return bookRef(curId()).collection('access').doc(who).update({ costs: on === true }); }

  /* what an invited person may know of a project: no profit share, no notes */
  var VP = ['name', 'client', 'contract', 'startDate', 'cpcDate', 'retPct', 'retCapPct', 'halfAtCpc', 'relPct', 'dlpMonths', 'termDays', 'createdAt'];
  /* the groups of a project: a list since 1.13.0 (groupIds), a single groupId before */
  function groupsOf(o) { var l = Array.isArray(o.groupIds) ? o.groupIds : (o.groupId ? [o.groupId] : []), out = []; l.forEach(function (g) { g = typeof g === 'string' ? g : ''; if (g && out.indexOf(g) < 0 && out.length < 20) out.push(g); }); return out; }
  function vpGroups(v) { return v ? (Array.isArray(v.gs) ? v.gs : (v.g ? [v.g] : [])) : []; }
  /* the copy keeps its first group as g, for apps from before 1.13.0, and all of them as gs */
  function safeProject(o) { var gs = groupsOf(o), x = { g: gs[0] || '', gs: gs }; VP.forEach(function (k) { if (o[k] !== undefined && o[k] !== null) x[k] = o[k]; }); return x; }
  function safeParty(o) { return { name: String(o.name || ''), kind: String(o.kind || '') }; }
  var CATS_DOC = '_cats';
  function safeCats(l) { return l.filter(function (c) { return c && typeof c.id === 'string'; }).slice(0, 60).map(function (c) { var o = { id: String(c.id).slice(0, 40) }; if (typeof c.name === 'string' && c.name) o.name = c.name.slice(0, 40); if (c.off === true) o.off = true; return o; }); }
  function same(a, b) { return JSON.stringify(Object.keys(a).sort().map(function (k) { return [k, a[k]]; })) === JSON.stringify(Object.keys(b).sort().map(function (k) { return [k, b[k]]; })); }

  /* The app's storage, kept in one company's books. Entries and their history lines are saved together, so the
     rules can check that nothing changes without a line in the history. */
  function openStore(bookId, onFail) {
    if (!isMine(bookId)) { CL.cur = ''; return viewStore(bookId); }
    CL.cur = bookId;
    var ref = bookRef(bookId), unsubs = [], known = {}, timer = null;
    /* A save has an end too. Seen on an iPhone: the app said "Saved", and the entry was never there, not after closing and
       opening the app either. The library answers a save on this device at once (the collection's listener fires, with
       or without internet). So a save now waits for that. Nothing within a few seconds, no answer from the server, and
       the library does not answer a question it can answer from the device -> the save is refused as 'stuck', and the
       app says so and loads itself afresh. */
    var seen = {}, waits = [], SAVE_WAIT = 4000, LOG_DAYS = 30, logParts = {}, logAll = false, logOn = false, logWait = [], feed = null;
    function landed() { waits.slice().forEach(function (w) { if (w.cs.every(function (c) { return (seen[c] || 0) > w.at[c]; })) w.ok(); }); }
    ALL.forEach(function (c) { known[c] = {}; });
    function gone(rm) { var x = {}; (rm || []).forEach(function (k) { if (/^[A-Za-z]\w{0,30}$/.test(k)) x[k] = FV().delete(); }); return x; }   // fields taken off an entry
    function clean(o) { var x = Object.assign({}, o); delete x.sat; delete x.lastLog; delete x.gone; delete x.usat; delete x.fat; return x; }
    /* keep the copies invited people read (vp, pub/info) the same as the real thing. Only writes what differs. */
    var live = null, liveSure = false, vp = null, pub, sets = null, liveN = null, liveNSure = false, vn = null, vg = null, vf = null, wantPf = null;
    /* Once the server has answered for the copies, the new rules are in force (and they never go back), so from
       then on a project and its copy are saved together: moving a project out of a group takes effect in that
       very save, also when this phone was offline at the time. */
    function v2() { return !!vp || ls('acct.v2') === bookId; }
    /* a save holds at most 500 writes: more copies than that go in several (before, none was written at all) */
    function chunked() {
      var bs = [], k = 0, cur = function () { if (k++ % 450 === 0) bs.push(CL.db.batch()); return bs[bs.length - 1]; };
      return { set: function (r, v) { cur().set(r, v); }, delete: function (r) { cur().delete(r); }, commit: function () { bs.forEach(function (x) { x.commit().catch(function () { /* tried again at the next change */ }); }); } };
    }
    function mirror() {
      if (!live || !liveSure || !vp || pub === undefined || !sets || !liveN || !liveNSure || !vn) return;
      var b = chunked(), n = 0, seen = {}, seenN = {};
      liveN.forEach(function (p) { seenN[p.id] = 1; var want = safeParty(p); if (!vn[p.id] || !same(vn[p.id], want)) { b.set(ref.collection('vn').doc(p.id), want); n++; } });
      Object.keys(vn).forEach(function (id) { if (!seenN[id] && id !== CATS_DOC) { b.delete(ref.collection('vn').doc(id)); n++; } });
      /* the company's own cost categories (names it gave, ones it added), for invited people who may see costs: kept with the
         names of suppliers, which only they can read. No list of its own = no document. */
      var wantC = null;
      if (Array.isArray(sets.cats) && sets.cats.length) wantC = { cats: safeCats(sets.cats) };
      if (Array.isArray(sets.kinds) && sets.kinds.length) { wantC = wantC || {}; wantC.kinds = safeCats(sets.kinds); }   // and its own kinds of supplier
      if (wantC ? (!vn[CATS_DOC] || !same(vn[CATS_DOC], wantC)) : !!vn[CATS_DOC]) { if (wantC) b.set(ref.collection('vn').doc(CATS_DOC), wantC); else b.delete(ref.collection('vn').doc(CATS_DOC)); n++; }
      live.forEach(function (p) { seen[p.id] = 1; var want = safeProject(p); if (!vp[p.id] || !same(vp[p.id], want)) { b.set(ref.collection('vp').doc(p.id), want); n++; } });
      Object.keys(vp).forEach(function (id) { if (!seen[id]) { b.delete(ref.collection('vp').doc(id)); n++; } });
      var info = { company: String(sets.company || '').slice(0, 80), currency: String(sets.currency || '').slice(0, 8) };
      /* the company's own names of the kinds of claim (1.17.0), for invited people who see claims */
      var ck = Array.isArray(sets.claimKinds) && sets.claimKinds.length ? safeCats(sets.claimKinds) : null, ckDiff = JSON.stringify((pub && pub.ck) || null) !== JSON.stringify(ck);
      if (ck || ckDiff) info.ck = ck;
      if (n) info.rev = Date.now();   // a copy was put right: tell invited people's apps to look again
      if (n || !pub || pub.company !== info.company || pub.currency !== info.currency || ckDiff) { b.set(ref.collection('pub').doc('info'), info, { merge: true }); n++; }
      if (n) b.commit();
    }
    /* One copy per group of each project (vg: what an invited person lists), and what each project made (vf: profit
       only). Saved apart from the rest: under cloud rules from before 1.13.0 these two are refused, and the other
       copies must not go down with them. */
    function vgWant(p) { var s = safeProject(p), o = {}; s.gs.forEach(function (g) { o[g + '~' + p.id] = Object.assign({ p: p.id }, s, { g: g }); }); return o; }
    function mirror2() {
      if (!live || !liveSure) return;
      var b = chunked(), n = 0, ids = {};
      if (vg) {
        var want = {}; live.forEach(function (p) { Object.assign(want, vgWant(p)); });
        Object.keys(want).forEach(function (id) { if (!vg[id] || !same(vg[id], want[id])) { b.set(ref.collection('vg').doc(id), want[id]); n++; } });
        Object.keys(vg).forEach(function (id) { if (!want[id]) { b.delete(ref.collection('vg').doc(id)); n++; } });
      }
      if (vf && wantPf) {
        live.forEach(function (p) { ids[p.id] = 1; var w = wantPf[p.id]; if (w && (!vf[p.id] || !same(vf[p.id], w))) { b.set(ref.collection('vf').doc(p.id), w); n++; } });
        Object.keys(vf).forEach(function (id) { if (!ids[id]) { b.delete(ref.collection('vf').doc(id)); n++; } });
      }
      if (n) b.commit();
    }
    function mirrorSoon() { clearTimeout(timer); timer = setTimeout(function () { mirror(); mirror2(); }, 1200); }
    var st = {
      cloud: true, strict: true, ro: false, bookId: bookId,
      start: function (onData, onSettings, onError) {
        feed = function (c, q, part) {
          unsubs.push(q.onSnapshot({ includeMetadataChanges: true }, function (snap) {
            var items = [], quotes = [], k = {};
            snap.forEach(function (d) { var o = d.data({ serverTimestamps: 'estimate' }); k[d.id] = o.gone ? 'gone' : 'live'; if (o.gone) return; var x = clean(o); x.id = d.id; (c === 'rems' && o.q ? quotes : items).push(x); });
            if (c === 'log') {   // the last month's lines, and all of them once the history is opened
              logParts[part] = { items: items, k: k }; var m = {}; k = {}; items = [];
              ['all', 'recent'].forEach(function (pt) { var x = logParts[pt]; if (x) { Object.keys(x.k).forEach(function (id) { k[id] = x.k[id]; }); x.items.forEach(function (o) { m[o.id] = o; }); } });
              Object.keys(m).forEach(function (id) { items.push(m[id]); });
              if (part === 'all' && !logAll) { logAll = true; logWait.splice(0).forEach(function (f) { f(); }); }
            }
            known[c] = k; seen[c] = (seen[c] || 0) + 1; onData(c, items, !snap.metadata.fromCache);
            if (c === 'rems') onData('quotes', quotes, !snap.metadata.fromCache);
            if (c === 'projects') { live = items; liveSure = !snap.metadata.fromCache && !snap.metadata.hasPendingWrites; mirrorSoon(); }
            if (c === 'parties') { liveN = items; liveNSure = !snap.metadata.fromCache && !snap.metadata.hasPendingWrites; mirrorSoon(); }
            landed();
          }, onError));
        };
        ALL.forEach(function (c) { feed(c, c === 'log' ? ref.collection('log').where('at', '>', Date.now() - LOG_DAYS * 864e5) : ref.collection(c), 'recent'); });
        if (logOn) feed('log', ref.collection('log'), 'all');
        unsubs.push(ref.onSnapshot(function (d) { sets = d.exists ? Object.assign({}, d.data().settings || {}) : {}; onSettings(Object.assign({}, sets)); mirrorSoon(); }, onError));
        /* refused under the old cloud rules: then nothing is copied, and nothing is lost.
           These three also hear when the server confirms what this phone wrote itself (META): without that, a copy this
           phone made first would stay 'from the cache' for good and the copies would never be checked again. */
        var META = { includeMetadataChanges: true };
        unsubs.push(ref.collection('vp').onSnapshot(META, function (snap) { if (snap.metadata.fromCache) return; vp = {}; snap.forEach(function (d) { vp[d.id] = d.data(); }); ls('acct.v2', bookId); mirrorSoon(); }, function () { vp = null; }));
        unsubs.push(ref.collection('vg').onSnapshot(META, function (snap) { if (snap.metadata.fromCache) return; vg = {}; snap.forEach(function (d) { vg[d.id] = d.data(); }); mirrorSoon(); }, function () { vg = null; }));
        unsubs.push(ref.collection('vf').onSnapshot(META, function (snap) { if (snap.metadata.fromCache) return; vf = {}; snap.forEach(function (d) { vf[d.id] = d.data(); }); mirrorSoon(); }, function () { vf = null; }));
        unsubs.push(ref.collection('vn').onSnapshot(META, function (snap) { if (snap.metadata.fromCache) return; vn = {}; snap.forEach(function (d) { vn[d.id] = d.data(); }); mirrorSoon(); }, function () { vn = null; }));
        unsubs.push(ref.collection('pub').doc('info').onSnapshot(META, function (d) { if (d.metadata.fromCache) return; pub = d.exists ? d.data() : null; mirrorSoon(); }, function () { pub = undefined; }));
      },
      /* The history is read in full only when it is opened: before, every start read every line ever written. */
      logFull: function () { return logAll; },
      needLog: function () { if (!logAll && !logOn) { logOn = true; if (feed) feed('log', ref.collection('log'), 'all'); } return logAll ? Promise.resolve() : new Promise(function (r) { logWait.push(r); }); },
      stop: function () { clearTimeout(timer); logOn = logAll = false; logParts = {}; feed = null; logWait.splice(0).forEach(function (f) { f(); }); unsubs.forEach(function (u) { u(); }); unsubs = []; waits.slice().forEach(function (w) { w.ok(); }); },
      gone: function (c, id) { return !!known[c] && known[c][id] === 'gone'; },
      /* ops: [{ t: 'put' | 'del', c: collection, o: object | id: id, log: id of the history line saved with it }] */
      commit: function (ops) {
        var b, who = me(), bump = false, alt = null, cs = [], at = {};
        try { b = CL.db.batch();
        ops.forEach(function (op) { var c0 = op.c === 'quotes' ? 'rems' : op.c; if (ALL.indexOf(c0) >= 0 && cs.indexOf(c0) < 0) { cs.push(c0); at[c0] = seen[c0] || 0; } });
        ops.forEach(function (op) {
          if (op.alt) alt = op.alt;   // what to save instead if the server will not take an edit joined to an earlier one
          var c = op.c === 'quotes' ? 'rems' : op.c, id = op.t === 'put' ? op.o.id : op.id, d = ref.collection(c).doc(id), exists = !!known[c][id];
          if (c === 'log') {
            if (op.t === 'del') b.delete(d);
            /* one more edit folded into an "edited" line inside its ten minutes: what the entry is now, and what any newly
               touched field was before. The rules let nothing else of the line change, and want the server's time on it. */
            else if (exists && op.fold) b.update(d, { snap: op.o.snap || null, names: op.o.names || null, ch: op.o.ch || [], was: op.o.was || {}, wn: op.o.wn || {}, n: op.o.n || 1, uat: op.o.uat || Date.now(), usat: FV().serverTimestamp() });
            else if (exists) b.update(d, { snap: op.o.snap || null, names: op.o.names || null, kind: op.o.kind || '' });   // an "added" line corrected inside the ten minutes
            else b.set(d, Object.assign({}, op.o, { by: CL.user.uid, byName: who.name, sat: FV().serverTimestamp() }));
          } else if (BOOKS.indexOf(c) >= 0) {
            if (op.t === 'del') { if (op.log) b.update(d, { gone: true, lastLog: op.log, updatedAt: Date.now() }); else b.delete(d); }   // deleted entries stay, marked gone; an undo really removes
            else if (!exists) b.set(d, Object.assign({}, op.o, { lastLog: op.log || '', sat: FV().serverTimestamp() }));
            else b.update(d, Object.assign({}, op.o, op.log ? { lastLog: op.log } : {}, op.log && op.fold ? { fat: FV().serverTimestamp() } : {}, gone(op.rm)));   // fat: the entry and its folded line are stamped in the same save
            if (c === 'projects' && v2()) {
              var was = vp && vp[id] ? vpGroups(vp[id]) : null, now = op.t === 'del' ? [] : groupsOf(op.o);
              if (op.t === 'del') b.delete(ref.collection('vp').doc(id)); else b.set(ref.collection('vp').doc(id), safeProject(op.o));
              /* the per-group copies too, when the server is known to take them: a group taken off goes in this same save */
              if (vg) { var wv = op.t === 'del' ? {} : vgWant(Object.assign({}, op.o, { id: id })); (was || []).forEach(function (g) { if (!wv[g + '~' + id]) b.delete(ref.collection('vg').doc(g + '~' + id)); }); Object.keys(wv).forEach(function (k) { b.set(ref.collection('vg').doc(k), wv[k]); }); }
              if (op.t === 'del' || !was || was.join('|') !== now.join('|')) bump = true;
            }
            if (op.moved || (op.t === 'del' && (c === 'docs' || c === 'pays'))) bump = true;
            if (c === 'parties' && v2()) { if (op.t === 'del') b.delete(ref.collection('vn').doc(id)); else b.set(ref.collection('vn').doc(id), safeParty(op.o)); }
          } else if (op.t === 'del') b.delete(d);
          else b.set(d, op.c === 'quotes' ? Object.assign({}, op.o, { q: 1 }) : op.o);
        });
        /* Something left what an invited person may see (a project changed group, an entry changed project or was
           deleted): the counter they watch goes up in the same save, and their apps ask the server afresh. */
        if (bump && v2()) b.set(ref.collection('pub').doc('info'), { rev: Date.now() }, { merge: true });
        } catch (e) { return Promise.reject(/invalid/.test(String((e && e.code) || '')) ? e : { code: 'stuck', how: 'throw' }); }   // the library itself gave up: said, not swallowed
        /* The save is kept on this device at once and sent when there is internet, so the app does not wait for the
           server. If the server refuses it, the screen goes back to what the server holds and onFail says so. */
        return new Promise(function (res, rej) {
          var over = false, w = { cs: cs, at: at, ok: function () { end(res); } };
          function end(f, v) { if (over) return; over = true; clearTimeout(t); waits = waits.filter(function (x) { return x !== w; }); f(v); }
          var t = setTimeout(function () { alive(bookId).then(function (a) { if (a && a.ok) end(res); else end(rej, { code: 'stuck', how: (a && a.how) || '?' }); }, function () { end(rej, { code: 'stuck', how: 'err' }); }); }, SAVE_WAIT);
          waits.push(w);
          b.commit().then(function () { end(res); }, function (e) { end(res); if (alt && /permission/.test((e && e.code) || '')) st.commit(alt).catch(function () { /* said once already */ }); else if (onFail) onFail(e); });
        });
      },
      canFold: function () { return v2(); },   // folding edits needs the cloud rules that came with groups
      /* what each project made, from the app's own sums: kept for the people who may see the profit (nothing else of the costs) */
      profits: function (map) { var w = {}; Object.keys(map || {}).forEach(function (id) { var v = +map[id]; if (isFinite(v)) w[id] = { profit: Math.round(v * 100) / 100 }; }); if (!wantPf || JSON.stringify(w) !== JSON.stringify(wantPf)) { wantPf = w; mirrorSoon(); } },
      put: function (c, o) { return st.commit([{ t: 'put', c: c, o: o }]); },
      del: function (c, id) { return st.commit([{ t: 'del', c: c, id: id }]); },
      setSettings: function (s) { ref.update({ settings: s }).catch(function (e) { if (onFail) onFail(e); }); return Promise.resolve(); }
    };
    return st;
  }

  /* The same storage for an invited person: read only, and only what their access document allows.
     One listener per group for its projects, then a small set per project, each asking for exactly what the
     rules allow, because the server refuses a question that could return anything more. */
  function viewStore(bookId) {
    var ref = bookRef(bookId), uid = CL.user.uid, base = [], grp = {}, per = {}, acc = null, accKnown = false, costs = false, sw = swOf(null), cb = null, names = {}, asked = {}, pubS = {}, vcats = null, vkinds = null, tell = null;
    function settingsOut() { if (tell) tell(Object.assign({}, pubS, costs && vcats ? { cats: vcats } : {}, costs && vkinds ? { kinds: vkinds } : {})); }
    /* with costs on: the company's own cost categories, so a bill shows the name the company gave its category */
    function askCats() { if (!costs) { vcats = null; vkinds = null; return; } ref.collection('vn').doc(CATS_DOC).get().then(function (d) { vcats = d.exists && Array.isArray(d.data().cats) ? d.data().cats : null; vkinds = d.exists && Array.isArray(d.data().kinds) ? d.data().kinds : null; settingsOut(); }, function () { /* not allowed, or offline: the built-in names */ }); }
    function stopProject(pid) { if (per[pid]) { per[pid].off.forEach(function (u) { u(); }); delete per[pid]; } }
    function out(c) {
      if (!cb) return;
      var items = [], sure = accKnown && Object.keys(grp).every(function (g) { return grp[g].sure; });
      Object.keys(per).forEach(function (pid) {
        var p = per[pid];
        if (c === 'projects') { var it = Object.assign({}, p.vp, { id: pid, groupId: p.vp.g || '', groupIds: vpGroups(p.vp) }); delete it.p; delete it.g; delete it.gs; if (p.pf) it.pf = p.pf; items.push(it); }
        else Object.keys(p[c] || {}).forEach(function (k) { items = items.concat(p[c][k]); sure = sure && p.sure[c + k]; });
      });
      if (c === 'parties') items = Object.keys(names).map(function (id) { return names[id]; }).filter(Boolean);
      cb(c, items, !!sure);
    }
    function all() { ['projects', 'docs', 'pays', 'log', 'parties'].forEach(out); }
    /* with costs on: the names of the suppliers and contractors on the bills and payments this person can see */
    function askNames() {
      if (!costs) return;
      var want = {};
      Object.keys(per).forEach(function (pid) { ['docs', 'pays'].forEach(function (c) { Object.keys(per[pid][c] || {}).forEach(function (k) { per[pid][c][k].forEach(function (o) { if (o.partyId) want[o.partyId] = 1; }); }); }); });
      Object.keys(want).forEach(function (id) {
        if (asked[id]) return; asked[id] = 1;
        ref.collection('vn').doc(id).get().then(function (d) { if (d.exists) { var a = d.data(); names[id] = { id: id, name: a.name || '', kind: a.kind || '' }; out('parties'); } }, function () { delete asked[id]; });
      });
    }
    function listen(pid, c, key, q) {
      var p = per[pid]; p[c] = p[c] || {}; if (!p[c][key]) p[c][key] = []; p.sure[c + key] = false;
      p.off.push(q.onSnapshot({ includeMetadataChanges: true }, function (snap) {
        if (per[pid] !== p) return; var items = [];
        snap.forEach(function (d) { var o = d.data({ serverTimestamps: 'estimate' }); if (o.gone) return; var x = Object.assign({}, o); delete x.sat; delete x.lastLog; delete x.gone; x.id = d.id; items.push(x); });
        p[c][key] = items; p.sure[c + key] = !snap.metadata.fromCache; out(c); if (c !== 'log') askNames();
      }, function () { if (per[pid] === p) { p[c][key] = []; p.sure[c + key] = true; out(c); } }));
    }
    function startProject(pid, vp, keep) {
      var p = per[pid] = keep || { off: [], vp: vp, sure: {} };
      var docs = ref.collection('docs').where('projectId', '==', pid), pays = ref.collection('pays').where('projectId', '==', pid), log = ref.collection('log').where('snap.projectId', '==', pid);
      /* each question asks for exactly what this person's switches open, no more (the server refuses one that could) */
      var inn = pays.where('dir', '==', 'in'), rcv = log.where('kind', '==', 'receive');
      if (sw.claims && sw.costs) listen(pid, 'docs', 'a', docs);
      else { if (sw.claims) listen(pid, 'docs', 'c', docs.where('type', '==', 'claim')); if (sw.costs) listen(pid, 'docs', 'b', docs.where('type', '==', 'bill')); }
      if (sw.claims && sw.ret && sw.costs) listen(pid, 'pays', 'a', pays);
      else {
        if (sw.costs) listen(pid, 'pays', 'o', pays.where('dir', '==', 'out'));
        if (sw.claims && sw.ret) listen(pid, 'pays', 'i', inn);
        else if (sw.claims) { listen(pid, 'pays', 'ic', inn.where('kind', '==', 'claim')); listen(pid, 'pays', 'io', inn.where('kind', '==', 'other')); }
        else if (sw.ret) listen(pid, 'pays', 'ir', inn.where('kind', '==', 'retention'));
      }
      if (sw.claims) listen(pid, 'log', 'claim', log.where('kind', '==', 'claim'));
      if (sw.claims && sw.ret) listen(pid, 'log', 'receive', rcv);
      else if (sw.claims) { listen(pid, 'log', 'rc', rcv.where('snap.kind', '==', 'claim')); listen(pid, 'log', 'ro', rcv.where('snap.kind', '==', 'other')); }
      else if (sw.ret) listen(pid, 'log', 'rr', rcv.where('snap.kind', '==', 'retention'));
      if (sw.costs) ['bill', 'pay'].forEach(function (k) { listen(pid, 'log', k, log.where('kind', '==', k)); });
      /* what the project made, worked out by the owner's app: only the profit */
      if (sw.profit) p.off.push(ref.collection('vf').doc(pid).onSnapshot(function (d) { if (per[pid] !== p) return; p.pf = d.exists && isFinite(+d.data().profit) ? { profit: +d.data().profit } : null; out('projects'); }, function () { if (per[pid] === p) { p.pf = null; out('projects'); } }));
      else p.pf = null;
    }
    /* the projects of every group this person is in */
    function projects() {
      var now = {};
      Object.keys(grp).forEach(function (g) { Object.keys(grp[g].vp).forEach(function (pid) { now[pid] = grp[g].vp[pid]; }); });
      Object.keys(per).forEach(function (pid) { if (!now[pid]) stopProject(pid); });
      Object.keys(now).forEach(function (pid) { if (per[pid]) per[pid].vp = now[pid]; else startProject(pid, now[pid]); });
      all();
    }
    function stopGroup(g) { if (grp[g]) { grp[g].off(); delete grp[g]; } }
    /* ask the server afresh for everything: what is on screen stays until the new answer is in */
    var lastFresh = 0, rev = null;
    function refresh() {
      lastFresh = Date.now();
      Object.keys(grp).forEach(function (g) { stopGroup(g); startGroup(g); });
      Object.keys(per).forEach(function (pid) { var p = per[pid]; p.off.forEach(function (u) { u(); }); p.off = []; startProject(pid, p.vp, p); });
    }
    function onShow() { if (document.visibilityState !== 'hidden' && Date.now() - lastFresh > 60000) refresh(); }
    /* A group's projects: the copies made for each group (vg, since 1.13.0, when a project can be in several), and the
       older copies that name one group (vp with g), for books whose owner has an older app. Both lists, put together. */
    function startGroup(g, tries) {
      var G = grp[g] = { vp: {}, a: {}, b: {}, sa: false, sb: false, sure: false, off: null, timer: null };
      function both() { G.vp = Object.assign({}, G.b, G.a); G.sure = G.sa && G.sb; projects(); }
      var ua = ref.collection('vg').where('g', '==', g).onSnapshot({ includeMetadataChanges: true }, function (snap) {
        if (grp[g] !== G) return; G.a = {}; snap.forEach(function (d) { var o = d.data(); if (o && typeof o.p === 'string' && o.p) G.a[o.p] = o; }); G.sa = !snap.metadata.fromCache; both();
      }, function () { if (grp[g] !== G) return; G.a = {}; G.sa = true; both(); });   // refused under older cloud rules: the older copies alone
      var ub = ref.collection('vp').where('g', '==', g).onSnapshot({ includeMetadataChanges: true }, function (snap) {
        if (grp[g] !== G) return; G.b = {}; snap.forEach(function (d) { G.b[d.id] = d.data(); }); G.sb = !snap.metadata.fromCache; both();
      }, function () {   // refused or cut off: show nothing of this group, and ask again a little later (a few times)
        if (grp[g] !== G) return; G.b = {}; G.sb = true; both();
        if ((tries || 0) < 4) G.timer = setTimeout(function () { if (grp[g] === G) { stopGroup(g); startGroup(g, (tries || 0) + 1); } }, 3000);
      });
      G.off = function () { clearTimeout(G.timer); ua(); ub(); };
    }
    var st = {
      cloud: true, strict: true, ro: true, bookId: bookId,
      /* what this person was given: how many groups, and whether costs too. known: false until the server said */
      lim: function () { return Object.assign({ known: accKnown, groups: acc && Array.isArray(acc.groups) ? acc.groups.length : 0 }, sw); },
      start: function (onData, onSettings, onError) {
        cb = onData; tell = onSettings;
        onData('rems', [], true); onData('quotes', [], true);
        var pubOn = false;
        base.push(ref.collection('access').doc(uid).onSnapshot({ includeMetadataChanges: true }, function (d) {
          if (d.metadata.hasPendingWrites) return;   // my own joining, not accepted by the server yet
          acc = d.exists ? d.data() : null; accKnown = !d.metadata.fromCache || d.exists;
          if (d.exists && !pubOn) { pubOn = true; base.push(ref.collection('pub').doc('info').onSnapshot(function (p) {
            var r = p.exists ? +p.data().rev || 0 : 0; if (rev !== null && r !== rev && !p.metadata.fromCache) refresh(); if (!p.metadata.fromCache) rev = r;
            pubS = p.exists ? { company: p.data().company || '', currency: p.data().currency || '' } : {}; if (p.exists && Array.isArray(p.data().ck)) pubS.claimKinds = p.data().ck; settingsOut(); askCats();
          }, function () { pubOn = false; pubS = {}; settingsOut(); })); }
          var want = acc && Array.isArray(acc.groups) ? acc.groups.filter(function (g) { return typeof g === 'string' && g; }).slice(0, 20) : [], nsw = swOf(acc); if (!nsw.claims) nsw.ret = false;   // retention is held from the claims: none without them
          if (JSON.stringify(nsw) !== JSON.stringify(sw)) { Object.keys(per).forEach(stopProject); sw = nsw; costs = sw.costs; names = {}; asked = {}; askCats(); settingsOut(); }
          Object.keys(grp).forEach(function (g) { if (want.indexOf(g) < 0) stopGroup(g); });
          want.forEach(function (g) { if (!grp[g]) startGroup(g); });
          projects();
        }, onError));
        onSettings({}); lastFresh = Date.now();
        document.addEventListener('visibilitychange', onShow);
      },
      stop: function () { document.removeEventListener('visibilitychange', onShow); cb = null; tell = null; base.forEach(function (u) { u(); }); base = []; Object.keys(grp).forEach(stopGroup); Object.keys(per).forEach(stopProject); },
      gone: function () { return false; },
      commit: function () { return Promise.reject({ code: 'permission-denied' }); },
      put: function () { return Promise.reject({ code: 'permission-denied' }); },
      del: function () { return Promise.reject({ code: 'permission-denied' }); },
      setSettings: function () { return Promise.reject({ code: 'permission-denied' }); }
    };
    return st;
  }

  /* Does the cloud library still answer on this phone? Asked when a company does not open: a question it answers from
     what the phone keeps, so no internet is needed. ok: it answered (found, or 'not kept here'); not ok: no answer in
     time, or an answer that is not one of those two. */
  function alive(bookId) {
    return new Promise(function (res) {
      var over = false, t = setTimeout(function () { end(false, 'late'); }, 1500);
      function end(ok, how) { if (over) return; over = true; clearTimeout(t); res({ ok: ok, how: how }); }
      try { bookRef(bookId).get({ source: 'cache' }).then(function () { end(true, 'hit'); }, function (e) { var c = String((e && e.code) || 'err'); end(c === 'unavailable', c === 'unavailable' ? 'miss' : c); }); }
      catch (e) { end(false, 'throw'); }
    });
  }

  /* A look into another of my companies without opening it: what the Overview's "to follow up" needs, read once.
     Kept for three minutes, so opening the list of companies again does not read it all again. */
  var peeked = {};
  function peek(bookId) {
    if (!isMine(bookId)) return Promise.reject({ code: 'permission-denied' });
    var p = peeked[bookId]; if (p && Date.now() - p.at < 180000) return p.data;
    var ref = bookRef(bookId), S = {};
    var data = Promise.all(['projects', 'parties', 'docs', 'pays', 'rems'].map(function (c) {
      return ref.collection(c).get().then(function (snap) { S[c] = []; snap.forEach(function (d) { var o = d.data(); if (o && !o.gone) S[c].push(o); }); });
    })).then(function () { S.quotes = S.rems.filter(function (o) { return o.q; }); S.rems = S.rems.filter(function (o) { return !o.q; }); var b = CL.books.filter(function (x) { return x.id === bookId; })[0]; S.settings = (b && b.settings) || {}; return S; });
    peeked[bookId] = { at: Date.now(), data: data }; data.catch(function () { delete peeked[bookId]; });
    return data;
  }

  /* ---------- notifications on this phone (Firebase Cloud Messaging) ----------
     The server (functions/) writes and sends them. This part only asks the phone for permission and keeps the phone's
     address (its token) on the person's own profile, with the language to write in. Off until config.js has FCM_VAPID_KEY. */
  var VAPID = window.FCM_VAPID_KEY || '';
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* private mode */ } return null; }
  function pushCan() { return !!(CFG && !CFG.emulatorHost && VAPID && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window && location.protocol === 'https:'); }
  function pushToken() {
    return loadScript('vendor/firebase-messaging-compat.js').then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
      return firebase.messaging().getToken({ vapidKey: VAPID, serviceWorkerRegistration: reg });
    }).then(function (tk) {
      if (!tk || !CL.user) return '';
      var old = ls('acct.pushtk'), up = { pushTokens: FV().arrayUnion(tk), lang: ls('acct.lang') || 'en', name: me().name, seen: Date.now() };
      ls('acct.pushtk', tk);
      return myDoc().set(up, { merge: true }).then(function () { if (old && old !== tk) return myDoc().update({ pushTokens: FV().arrayRemove(old) }).catch(function () { /* tidy next time */ }); }).then(function () { return tk; });
    });
  }
  var push = {
    /* 'none': not set up in config · 'unsupported': this browser cannot · 'ios': iPhone, not opened from the Home Screen ·
       'signedout' · 'blocked': refused in the phone's settings · 'off' · 'on' */
    state: function () {
      if (!CFG || !VAPID) return 'none';
      if (!pushCan()) return /iPhone|iPad|iPod/.test(navigator.userAgent || '') && !(navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)) ? 'ios' : 'unsupported';
      if (!CL.user) return 'signedout';
      if (Notification.permission === 'denied') return 'blocked';
      return Notification.permission === 'granted' && ls('acct.push') === CL.user.uid ? 'on' : 'off';
    },
    /* at start and after sign-in: keep the saved address fresh, without ever asking by itself */
    start: function () { if (push.state() === 'on') pushToken().catch(function () { /* next start */ }); },
    enable: function () {
      if (!pushCan() || !CL.user) return Promise.resolve(push.state());
      return Promise.resolve(Notification.requestPermission()).then(function (p) {
        if (p !== 'granted') return push.state();
        return pushToken().then(function (tk) { if (!tk) throw new Error('no token'); ls('acct.push', CL.user.uid); return 'on'; });
      });
    },
    disable: function () {
      var tk = ls('acct.pushtk'); ls('acct.push', null); ls('acct.pushtk', null);
      if (!tk || !CL.user || !CL.db) return Promise.resolve('off');
      return myDoc().update({ pushTokens: FV().arrayRemove(tk) }).then(function () { return 'off'; }, function () { return 'off'; });
    },
    /* the language notifications are written in follows the app's language */
    lang: function (l) { if (push.state() === 'on') myDoc().set({ lang: l }, { merge: true }).catch(function () { /* next start */ }); }
  };

  window.AcctCloud = {
    on: !!CFG,
    init: init,
    listen: function (f) { heard.push(f); },
    known: function () { return CL.known; },
    booksKnown: function () { return CL.booksKnown; },
    error: function () { return CL.error; },
    user: function () { return CL.user ? Object.assign({ uid: CL.user.uid, photo: CL.user.photoURL || '' }, me()) : null; },
    books: function () { return CL.books.slice(); },
    multi: function () { return CL.multi === true; },
    createBook: createBook, peek: peek, alive: alive,
    push: push,
    signIn: signIn, signOut: signOut, createOwn: createOwn, dropBook: dropBook, groupCode: groupCode, dropGroup: dropGroup, join: join, drop: drop, setCosts: setCosts, setSwitches: setSwitches, swOf: swOf, openStore: openStore, okCode: okCode,
    /* local testing against the emulator only: sign in as a made-up Google person */
    testSignIn: function (p) { if (!CFG || !CFG.emulatorHost) return Promise.reject(new Error('emulator only')); return CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify(p))); }
  };
})();
