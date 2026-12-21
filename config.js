/* Settings for the copy of the app that runs on its own web address (not inside Claude).
   APP_SHARE_URL: the address the QR code points to. Leave '' to use the address the app is opened at. */
window.APP_SHARE_URL = '';

/* Firebase web config for sign-in and sync (project alvis-account-app). These values identify the project; they are
   not secrets. What protects the data is the rules in firestore.rules and the list of authorised domains. */
window.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyC-h2YSwXSc0YtjiYGEPAopHp6COj3sXCw',
  authDomain: 'alvis-account-app.firebaseapp.com',
  projectId: 'alvis-account-app',
  storageBucket: 'alvis-account-app.firebasestorage.app',
  messagingSenderId: '343735659438',
  appId: '1:343735659438:web:d97c0b11f9dd098471b63f'
};

/* Web Push key for notifications on the phone (Firebase console > Project settings > Cloud Messaging > Web Push
   certificates). It is a public key. With '' here, the app shows no phone notifications switch. */
window.FCM_VAPID_KEY = 'BMvy3kjkplthVr6jpXvaDtiUZb_m22rtP6MhM6cg9Geer4hUWjLY6oNw9TsP9K0rvhdDcUbaPQ6vd_U1PQG3G10';
