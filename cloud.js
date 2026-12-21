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
  var loaded = {};
  function loadScript(src) { return loaded[src] || (loaded[src] = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = function (e) { delete loaded[src]; no(e); }; document.head.appendChild(s); })); }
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
      CL.auth.onAuthStateChanged(function (u) { CL.user = u; CL.known = true; watchBooks(); emit(); if (u) setTimeout(push.start, 3000); });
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
  /* signing out also stops this phone's notifications for the account, so the next person on the phone gets none */
  function signOut() { if (!CL.auth) return Promise.resolve(); return push.disable().catch(function () { /* offline: sign out anyway */ }).then(function () { return CL.auth.signOut(); }); }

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

  /* ---------- notifications on this phone (Firebase Cloud Messaging) ----------
     The server (functions/) writes and sends them. This part only asks the phone for permission and keeps the phone's
     address (its token) on the person's own profile, with the language to write in. Off until config.js has FCM_VAPID_KEY. */
  var VAPID = window.FCM_VAPID_KEY || '';
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* private mode */ } return null; }
  function pushCan() { return !!(CFG && !CFG.emulatorHost && VAPID && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window && location.protocol === 'https:'); }
  function myDoc() { return CL.db.collection('users').doc(CL.user.uid); }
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
    push: push,
    signIn: signIn, signOut: signOut, createOwn: createOwn, newCode: newCode, join: join, drop: drop, openStore: openStore, okCode: okCode,
    /* local testing against the emulator only: sign in as a made-up Google person */
    testSignIn: function (p) { if (!CFG || !CFG.emulatorHost) return Promise.reject(new Error('emulator only')); return CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify(p))); }
  };
})();
