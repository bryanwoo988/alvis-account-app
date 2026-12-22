/* The server side of the phone notifications. Small jobs, all in the same region as the database:
     entryChanged  an entry was edited or deleted after its ten minutes -> tell the people invited to that project's group
                   (bills and payments only those the owner switched costs on for)
     groupJoined   someone entered a group's invitation code -> tell the owner who, and which group
     viewerJoined  a company's own document changed. Since 1.11.5: the owner asked to delete a company -> look that it is
                   empty, and only then remove it (the app cannot delete one; the rules refuse). The old job of this
                   function, from before groups, finds nothing now
     morning       every day at 9:00 (Malaysia time) -> tell the owner what is newly due, tenders to follow up included
   What to say and to whom is in notify.js. core.js and i18n.js are the app's own files, copied in at deploy,
   so the server counts and words things exactly as the app does. */
process.env.TZ = 'Asia/Kuala_Lumpur';   // "today" for due dates is the Malaysian day
const { onDocumentCreated, onDocumentUpdated, onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

initializeApp();
const N = require('./notify.js')({ db: getFirestore(), FieldValue, getMessaging, K: require('./core.js'), I18N: require('./i18n.js') });
const REGION = 'asia-southeast1';   // must be where the Firestore database is

exports.entryChanged = onDocumentCreated({ document: 'books/{bookId}/log/{logId}', region: REGION, maxInstances: 2 },
  e => N.onLog(e.params.bookId, e.data ? e.data.data() : null));
exports.groupJoined = onDocumentWritten({ document: 'books/{bookId}/access/{who}', region: REGION, maxInstances: 2 },
  e => N.onAccess(e.params.bookId, e.params.who, e.data.before.exists ? e.data.before.data() : null, e.data.after.exists ? e.data.after.data() : null));
exports.viewerJoined = onDocumentUpdated({ document: 'books/{bookId}', region: REGION, maxInstances: 2 },
  e => N.onBook(e.params.bookId, e.data.before.data(), e.data.after.data()));
exports.morning = onSchedule({ schedule: 'every day 09:00', timeZone: 'Asia/Kuala_Lumpur', region: REGION, maxInstances: 1, timeoutSeconds: 300 },
  () => N.daily());
