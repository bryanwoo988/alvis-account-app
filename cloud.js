/* Sign-in and books kept in the cloud, done the way Map Notes does it: Google sign-in, the data in Firestore,
   and an invitation code for other people. Nothing in this file runs unless config.js holds a Firebase web config,
   so without one the app is exactly the local app it was.

   What is where (see firestore.rules for who may do what):
     books/{ownerUid}                      the company's books: name, owner, members, viewers, invitation code, settings
     books/{ownerUid}/projects|parties|docs|pays/{id}   the entries
     books/{ownerUid}/log/{id}             the history: lines are only added
     books/{ownerUid}/rems/{id}            reminders
     codes/{code}                          invitation code -> whose books
     users/{uid}                           your own profile */
(function () {
  var CFG = window.FIREBASE_CONFIG || null;
  var BOOKS = ['projects', 'parties', 'docs', 'pays'], ALL = BOOKS.concat(['log', 'rems']);
  var CL = { user: null, known: false, booksKnown: false, books: [], error: null, loading: null, auth: null, db: null, unsub: null };
  var heard = [];
  function emit() { heard.slice().forEach(function (f) { try { f(); } catch (e) { /* a listener's own problem */ } }); }
  function loadScript(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  var CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no 0/O/1/I, so a code read out loud is not mistyped
  function genCode() { var a = new Uint8Array(6); (window.crypto || window.msCrypto).getRandomValues(a); return Array.prototype.map.call(a, function (b) { return CODE_ABC[b % CODE_ABC.length]; }).join(''); }
  function okCode(c) { return /^[A-Z0-9]{6,12}$/.test(c || ''); }
  function FV() { return firebase.firestore.FieldValue; }
  function me() { var u = CL.user || {}; return { name: u.displayName || (u.email || '').split('@')[0] || '', email: u.email || '' }; }
  function bookRef(id) { return CL.db.collection('books').doc(id); }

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
      CL.auth.onAuthStateChanged(function (u) { CL.user = u; CL.known = true; watchBooks(); emit(); });
      return true;
    }).catch(function (e) { CL.error = e; CL.known = true; emit(); return false; });
    return CL.loading;
  }
  /* the books this person owns or was invited to */
  function watchBooks() {
    if (CL.unsub) { CL.unsub(); CL.unsub = null; }
    CL.books = []; CL.booksKnown = false;
    if (!CL.user) return;
    var uid = CL.user.uid;
    CL.unsub = CL.db.collection('books').where('members', 'array-contains', uid).onSnapshot(function (snap) {
      var list = [];
      snap.forEach(function (d) {
        var b = d.data(), st = b.settings || {};
        list.push({ id: d.id, mine: d.id === uid, name: String(st.company || b.name || ''), owner: b.owner, members: b.members || [], viewers: b.viewers || [], memberInfo: b.memberInfo || {}, joinCode: b.joinCode || '' });
      });
      list.sort(function (a, b) { return (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || (a.name < b.name ? -1 : 1); });
      CL.books = list; CL.booksKnown = true; CL.error = null; emit();
    }, function (e) { CL.error = e; CL.booksKnown = true; emit(); });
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
  function signOut() { return CL.auth ? CL.auth.signOut() : Promise.resolve(); }

  /* my own company's books: one per account, under my own id */
  function createOwn(name) {
    var uid = CL.user.uid, code = genCode(), b = CL.db.batch(), info = {}; info[uid] = Object.assign({ role: 'owner', joined: Date.now() }, me());
    b.set(bookRef(uid), { owner: uid, name: String(name || '').slice(0, 80), members: [uid], viewers: [], memberInfo: info, joinCode: code, settings: {}, created: Date.now() });
    b.set(CL.db.collection('codes').doc(code), { bookId: uid, created: Date.now() });
    return b.commit().then(function () { return uid; });
  }
  function newCode() {   /* the old code stops working at once */
    var uid = CL.user.uid, mine = CL.books.filter(function (x) { return x.mine; })[0], code = genCode(), b = CL.db.batch();
    if (mine && okCode(mine.joinCode)) b.delete(CL.db.collection('codes').doc(mine.joinCode));
    b.update(bookRef(uid), { joinCode: code }); b.set(CL.db.collection('codes').doc(code), { bookId: uid, created: Date.now() });
    return b.commit().then(function () { return code; });
  }
  /* someone with the code adds themself as a viewer: they can read everything and change nothing */
  function join(code) {
    code = String(code || '').trim().toUpperCase();
    if (!okCode(code)) return Promise.reject({ code: 'bad-code' });
    var uid = CL.user.uid;
    return CL.db.collection('codes').doc(code).get().then(function (d) {
      if (!d.exists) throw { code: 'bad-code' };
      var id = d.data().bookId; if (id === uid) throw { code: 'own-code' };
      if (CL.books.some(function (x) { return x.id === id; })) return id;
      var up = { members: FV().arrayUnion(uid), viewers: FV().arrayUnion(uid), lastJoinCode: code };
      up['memberInfo.' + uid] = Object.assign({ role: 'viewer', joined: Date.now() }, me());
      return bookRef(id).update(up).then(function () { return id; });
    });
  }
  function drop(bookId, who) {   /* a viewer leaves, or the owner takes a viewer out */
    var up = { members: FV().arrayRemove(who), viewers: FV().arrayRemove(who) }; up['memberInfo.' + who] = FV().delete();
    return bookRef(bookId).update(up);
  }

  /* The app's storage, kept in one company's books. Entries and their history lines are saved together, so the
     rules can check that nothing changes without a line in the history. */
  function openStore(bookId, onFail) {
    var ref = bookRef(bookId), unsubs = [], known = {}, mine = bookId === CL.user.uid;
    ALL.forEach(function (c) { known[c] = {}; });
    function clean(o) { var x = Object.assign({}, o); delete x.sat; delete x.lastLog; delete x.gone; return x; }
    var st = {
      cloud: true, strict: true, ro: !mine, bookId: bookId,
      start: function (onData, onSettings, onError) {
        ALL.forEach(function (c) {
          unsubs.push(ref.collection(c).onSnapshot({ includeMetadataChanges: true }, function (snap) {
            var items = [], k = {};
            snap.forEach(function (d) { var o = d.data({ serverTimestamps: 'estimate' }); k[d.id] = o.gone ? 'gone' : 'live'; if (o.gone) return; var x = clean(o); x.id = d.id; items.push(x); });
            known[c] = k; onData(c, items, !snap.metadata.fromCache);
          }, onError));
        });
        unsubs.push(ref.onSnapshot(function (d) { onSettings(d.exists ? Object.assign({}, d.data().settings || {}) : {}); }, onError));
      },
      stop: function () { unsubs.forEach(function (u) { u(); }); unsubs = []; },
      gone: function (c, id) { return !!known[c] && known[c][id] === 'gone'; },
      /* ops: [{ t: 'put' | 'del', c: collection, o: object | id: id, log: id of the history line saved with it }] */
      commit: function (ops) {
        if (!mine) return Promise.reject({ code: 'permission-denied' });
        var b = CL.db.batch(), who = me();
        ops.forEach(function (op) {
          var id = op.t === 'put' ? op.o.id : op.id, d = ref.collection(op.c).doc(id), exists = !!known[op.c][id];
          if (op.c === 'log') {
            if (op.t === 'del') b.delete(d);
            else if (exists) b.update(d, { snap: op.o.snap || null, names: op.o.names || null, kind: op.o.kind || '' });   // an "added" line corrected inside the ten minutes
            else b.set(d, Object.assign({}, op.o, { by: CL.user.uid, byName: who.name, sat: FV().serverTimestamp() }));
          } else if (BOOKS.indexOf(op.c) >= 0) {
            if (op.t === 'del') { if (op.log) b.update(d, { gone: true, lastLog: op.log, updatedAt: Date.now() }); else b.delete(d); }   // deleted entries stay, marked gone; an undo really removes
            else if (!exists) b.set(d, Object.assign({}, op.o, { lastLog: op.log || '', sat: FV().serverTimestamp() }));
            else b.update(d, op.log ? Object.assign({}, op.o, { lastLog: op.log }) : Object.assign({}, op.o));
          } else if (op.t === 'del') b.delete(d); else b.set(d, op.o);
        });
        /* The save is kept on this device at once and sent when there is internet, so the app does not wait for the
           server. If the server refuses it, the screen goes back to what the server holds and onFail says so. */
        b.commit().catch(function (e) { if (onFail) onFail(e); });
        return Promise.resolve();
      },
      put: function (c, o) { return st.commit([{ t: 'put', c: c, o: o }]); },
      del: function (c, id) { return st.commit([{ t: 'del', c: c, id: id }]); },
      setSettings: function (s) { if (!mine) return Promise.reject({ code: 'permission-denied' }); ref.update({ settings: s }).catch(function (e) { if (onFail) onFail(e); }); return Promise.resolve(); }
    };
    return st;
  }

  window.AcctCloud = {
    on: !!CFG,
    init: init,
    listen: function (f) { heard.push(f); },
    known: function () { return CL.known; },
    booksKnown: function () { return CL.booksKnown; },
    error: function () { return CL.error; },
    user: function () { return CL.user ? Object.assign({ uid: CL.user.uid }, me()) : null; },
    books: function () { return CL.books.slice(); },
    signIn: signIn, signOut: signOut, createOwn: createOwn, newCode: newCode, join: join, drop: drop, openStore: openStore, okCode: okCode,
    /* local testing against the emulator only: sign in as a made-up Google person */
    testSignIn: function (p) { if (!CFG || !CFG.emulatorHost) return Promise.reject(new Error('emulator only')); return CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify(p))); }
  };
})();
