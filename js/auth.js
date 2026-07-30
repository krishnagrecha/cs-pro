import { auth } from './firebase-config.js';

/**
 * Creates a new user account
 * @param {string} email
 * @param {string} password
 * @returns {Promise<Object>} The user object
 */
export async function signUp(email, password) {
  try {
    const userCredential = await auth.createUserWithEmailAndPassword(email, password);
    return userCredential.user;
  } catch (error) {
    console.error("Error signing up:", error);
    throw error;
  }
}

/**
 * Signs in an existing user
 * @param {string} email
 * @param {string} password
 * @returns {Promise<Object>} The user object
 */
export async function signIn(email, password) {
  try {
    const userCredential = await auth.signInWithEmailAndPassword(email, password);
    return userCredential.user;
  } catch (error) {
    console.error("Error signing in:", error);
    throw error;
  }
}

/**
 * Signs out the current user
 * @returns {Promise<void>}
 */
export async function signOutUser() {
  try {
    await auth.signOut();
  } catch (error) {
    console.error("Error signing out:", error);
    throw error;
  }
}

/**
 * Sends a password reset email
 * @param {string} email
 * @returns {Promise<void>}
 */
export async function resetPassword(email) {
  try {
    await auth.sendPasswordResetEmail(email);
  } catch (error) {
    console.error("Error sending reset email:", error);
    throw error;
  }
}

/**
 * Subscribes to authentication state changes
 * @param {function} callback - Function called with user object on change
 * @returns {function} Unsubscribe function
 */
export function onAuthChange(callback) {
  return auth.onAuthStateChanged(callback);
}

/**
 * Gets the currently signed-in user
 * @returns {Object|null} The user object or null
 */
export function getCurrentUser() {
  return auth.currentUser;
}

/**
 * Auth guard: redirects to index.html if user is not logged in
 */
export function requireAuth() {
  auth.onAuthStateChanged((user) => {
    if (!user) {
      window.location.href = 'index.html';
    }
  });
}
