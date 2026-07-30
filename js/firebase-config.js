/**
 * Firebase Configuration (Compat SDK via global scripts)
 *
 * Requires these scripts loaded before this module:
 * - firebase-app-compat.js
 * - firebase-auth-compat.js
 * - firebase-firestore-compat.js
 */

const firebaseConfig = {
  apiKey: "AIzaSyBuh11wVCpSSMcEcNxSjBP2L8WJ2T9DQm4",
  authDomain: "cs-pro-11118.firebaseapp.com",
  projectId: "cs-pro-11118",
  storageBucket: "cs-pro-11118.firebasestorage.app",
  messagingSenderId: "589274779362",
  appId: "1:589274779362:web:b08012059802f06a70d8bb",
  measurementId: "G-S90T1L199N"
};

if (!window.firebase) {
  throw new Error('Firebase SDK scripts failed to load. Check your network connection.');
}

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

export const auth = firebase.auth();
export const db = firebase.firestore();
export default firebase;
