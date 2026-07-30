import firebase, { db } from './firebase-config.js';

/**
 * Loads all tasks for a user
 * @param {string} userId - The user's ID
 * @returns {Promise<Array>} Array of tasks
 */
export async function loadTasks(userId) {
  try {
    const docRef = db.collection('users').doc(userId).collection('data').doc('schedule');
    const docSnap = await docRef.get();

    if (docSnap.exists) {
      const data = docSnap.data();
      return data.tasks || [];
    } else {
      return [];
    }
  } catch (error) {
    console.error("Error loading tasks:", error);
    throw new Error("Failed to load tasks");
  }
}

/**
 * Saves all tasks for a user
 * @param {string} userId - The user's ID
 * @param {Array} tasks - Array of task objects
 * @returns {Promise<void>}
 */
export async function saveTasks(userId, tasks) {
  try {
    const docRef = db.collection('users').doc(userId).collection('data').doc('schedule');
    await docRef.set({
      tasks: tasks,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  } catch (error) {
    console.error("Error saving tasks:", error);
    throw new Error("Failed to save tasks");
  }
}

/**
 * Deletes all tasks for a user
 * @param {string} userId - The user's ID
 * @returns {Promise<void>}
 */
export async function deleteAllTasks(userId) {
  try {
    const docRef = db.collection('users').doc(userId).collection('data').doc('schedule');
    await docRef.delete();
  } catch (error) {
    console.error("Error deleting tasks:", error);
    throw new Error("Failed to delete tasks");
  }
}

/**
 * Sets up real-time sync for tasks
 * @param {string} userId - The user's ID
 * @param {function} callback - Function called with tasks array on change
 * @returns {function} Unsubscribe function
 */
export function setupRealtimeSync(userId, callback) {
  try {
    const docRef = db.collection('users').doc(userId).collection('data').doc('schedule');

    return docRef.onSnapshot((docSnap) => {
      if (docSnap.exists) {
        const data = docSnap.data();
        callback(data.tasks || []);
      } else {
        callback([]);
      }
    }, (error) => {
      console.error("Realtime sync error:", error);
    });
  } catch (error) {
    console.error("Error setting up real-time sync:", error);
    throw new Error("Failed to set up sync");
  }
}

// Timeout ID for debouncing
let saveTimeout = null;

/**
 * Debounced save to avoid excessive writes
 * @param {string} userId - The user's ID
 * @param {Array} tasks - Array of task objects
 * @param {number} delayMs - Delay in milliseconds (default 1000)
 */
export function debouncedSave(userId, tasks, delayMs = 1000) {
  if (saveTimeout) {
    clearTimeout(saveTimeout);
  }

  saveTimeout = setTimeout(() => {
    saveTasks(userId, tasks).catch(err => {
      console.error("Debounced save failed:", err);
    });
  }, delayMs);
}
