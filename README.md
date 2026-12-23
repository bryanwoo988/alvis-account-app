# Accounting App (做账 App)

Project accounts for a contracting company: projects, progress claims, bills from suppliers and
contractors, money in and out, where the money was spent, profit and a share of it, and when
retention money comes back. Chinese, English and Bahasa Melayu.

Plain HTML, CSS and JavaScript. No build step: open `index.html` from any static host.

## Files

- `index.html`: the page, and the small script that applies the look before the page draws.
- `styles.css`: all styles. Eight looks (4 light, 4 dark) are sets of colour tokens at the top.
- `i18n.js`: every word, as `key: [中文, English, Bahasa Melayu]`.
- `core.js`: the calculations (retention schedule, profit, balances, follow-ups, CSV). No DOM, runs in Node.
- `app.js`: screens, forms, storage, exports.
- `changelog.js`: the version number and the version history shown in Settings.
- `config.js`: `APP_SHARE_URL`, the address the QR code points to.
- `vendor/`: `qrcode.js` (qrcode-generator, MIT) and `exceljs.min.js` (ExcelJS, MIT), loaded only when used.
- `sw.js`, `manifest.webmanifest`, `icon.svg`: install to the home screen and work offline.

## Where the data is kept

On its own web address the app keeps the books in that browser only (`localStorage`). Nothing is sent
anywhere. Settings has a backup file to download and restore. There is no sign-in and no sync between
devices. Inside Claude the same code keeps the books in the page's own store instead.

Reading an LOA or agreement needs Claude, so it only works when the page is opened inside Claude.

## When you change something

Add a line to `changelog.js`, raise `APP_VERSION`, and set `V` in `sw.js` to `accounting-app-v` + that version.
Every release needs a new version: phones keep one saved copy per version, and the new `V` is what makes the app say "New version available" (the same way Map Notes does it).

## Sign-in and sharing (off until set up)

The app works without an account: everything stays in the browser of the device. Google sign-in, sync, and inviting
someone to view the accounts with a code are built in but stay off until a Firebase web config is put in `config.js`
as `window.FIREBASE_CONFIG = { apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId }`.

Setting up the Firebase project (free Spark plan):

1. Create a new Firebase project. Google Analytics is not needed.
2. Add a Web app to it and copy the `firebaseConfig` values into `config.js`.
3. Authentication → Sign-in method → turn on Google.
4. Authentication → Settings → Authorised domains → add the site's domain (for GitHub Pages: `<user>.github.io`).
5. Firestore Database → Create database → production mode → pick a region (for Malaysia: `asia-southeast1`).
6. Firestore → Rules → paste the whole of `firestore.rules` → Publish.

How it is laid out: one set of books per owner at `books/{ownerUid}`; only the owner writes; people who join with the
code can read everything and change nothing; every add, edit and delete is written together with a line in `log`, and
the rules refuse an edit or delete that comes without one. Lines in `log` cannot be changed or removed.

## Notifications on the phone (off until set up)

The app side is in `cloud.js` (the "Notifications on this phone" switch in Settings) and `sw.js` (shows a push).
The server side is in `functions/`: four small Cloud Functions that send through Firebase Cloud Messaging.
Cloud Functions need the project to be on the Blaze plan.

- `entryChanged`: an entry was edited or deleted after its ten minutes: the people invited to that project's group are told
  (claims and money received; bills and payments only where the owner switched costs on). More edits within ten minutes
  of the first join its history line and tell nobody again.
- `groupJoined`: someone joined a group with its invitation code: the owner is told who, and which group.
- `viewerJoined`: a company's own document changed. Since 1.11.5 it carries out "delete this company": the app cannot delete a company (the rules refuse), it only asks; this function looks that the company has nothing in it at all, and only then removes it. The first company of an account, and any company with an entry, a project or a line of history, always stays. (Its old job, from the time of the single invitation code, finds nothing now.)
- `morning`: every day at 9:00 (Malaysia time) the owner is told what became due since the last morning, in one
  notification: from one company it carries that company's name and opens it; from several it says how many things in
  how many companies and opens the list of companies.

One account can keep several companies. The first company's books are at `books/{ownerUid}`, each further one at
`books/{ownerUid}~{shortId}`; whose books they are is read from that id, in the rules and in the functions alike.
Every notification has its company's name as the title and `?book={bookId}` in its address, so a tap opens that company.
Each company has its own notification switches (`settings.notify`); a company the owner put away (`settings.hidden`) tells nothing.

Set-up: put the project's Web Push public key in `config.js` as `window.FCM_VAPID_KEY`, then deploy from the repo:

    cp core.js i18n.js functions/ && (cd functions && npm install) && firebase deploy --only firestore:rules,functions --project alvis-account-app

`functions/core.js` and `functions/i18n.js` are copies of the app's own files, so the server counts and words things
exactly as the app does. Copy them again and redeploy when the server code changes.

### Claims in kinds (1.17.0)

A claim (`docs`, `type: 'claim'`) may carry `kind` (`dep`, `prog`, `final`, `vo`, or an id from `settings.claimKinds`; none = `prog`).
A deposit's `amount` is the deposit. Any other claim with a deposit taken back keeps `work` (the work done this time) and
`back` (deposit taken back); its `amount` is `work - back`, so totals stay sums of `amount`. Retention is worked out on the work.
A complaint: `held` (money held up, not chased as late), `issue` (what it is); once settled, `settled: true` and `deduct`
(what the client took off: it comes off the claim, the income, the profit and what is still to receive).
A project may carry `depMode` (`next` = from the next claims, the default; `last` = on the final claim) and `noRet`
(kinds that hold no retention; default `['dep']`). The owner's own names of the kinds are copied to `pub/info.ck` for invited people.

## Refunds and speed (1.18.0)
- A refund is a payment kept with the money it gives back. Money back to a client: `dir: 'in'`, `kind: 'claim'` (on a claim) or `'other'`, `refund: true`; it lowers what was received. Money back from a supplier: `dir: 'out'`, `kind: 'bill'`, `refund: true`; it lowers what was paid on that bill. `K.signed(p)` gives the amount with its sign and `K.cashDir(p)` where the money really went. Kept under the old kinds so invited people see a refund exactly where they see the payment it undoes (no rules change).
- `docView.over`: what a claim or bill was paid beyond what it asked.
- Signed in, the owner's app listens only to history lines of the last 30 days at the start (`where('at', '>', …)`); the whole history is read when the History tab, a list's delete check or a restore needs it (`store.needLog()`).
- An edit in the cloud also removes the fields taken off the entry (`op.rm` → `FieldValue.delete()`); a claim or bill moved to another project takes its payments along.
