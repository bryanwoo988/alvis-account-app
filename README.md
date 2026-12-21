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
