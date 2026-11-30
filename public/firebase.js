const firebaseConfig = {
  apiKey: "AIzaSyDRoFs07YoRd8EWlOKQQPz3XZxiy-GIzTE",
  authDomain: "whisperplusme-46d9c.firebaseapp.com",
  databaseURL: "https://whisperplusme-46d9c-default-rtdb.firebaseio.com",
  projectId: "whisperplusme-46d9c",
  storageBucket: "whisperplusme-46d9c.firebasestorage.app",
  messagingSenderId: "858087320089",
  appId: "1:858087320089:web:773c787b9f80075b0fd888"
};

firebase.initializeApp(firebaseConfig);

/* App Check is switched off. It ran a paid reCAPTCHA check on every visit (and again every hour
   a tab stayed open), and it was never enforced, so it cost money without blocking anything.
   If you ever turn it back on, enforce it at the same time, and set the token to last 7 days. */

console.log("🔥 Firebase Connected");
