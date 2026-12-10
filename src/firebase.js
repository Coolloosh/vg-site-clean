// Firebase is loaded on demand only (dynamic import). Nothing from the `firebase` package may be
// statically imported anywhere in the app, or it ends up in the entry chunk again.
// Firebase Analytics was removed on purpose: Vercel Analytics covers page views.

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseConfigured = Object.values(firebaseConfig).every(Boolean);

let authPromise = null;
let firestorePromise = null;

/**
 * Resolves to `{ app, auth, authApi }` (authApi = the `firebase/auth` module), or `null` when
 * Firebase env vars are missing. Initializes the app once.
 */
export function getFirebaseAuth() {
  if (!firebaseConfigured) return Promise.resolve(null);
  if (!authPromise) {
    authPromise = Promise.all([import('firebase/app'), import('firebase/auth')])
      .then(([{ getApps, initializeApp }, authApi]) => {
        const app = getApps()[0] || initializeApp(firebaseConfig);
        // initializeAuth without a popup/redirect resolver: the site only uses email + password,
        // so this skips the ~140 KB auth iframe that getAuth() would preload.
        const auth = authApi.initializeAuth(app, {
          persistence: [
            authApi.indexedDBLocalPersistence,
            authApi.browserLocalPersistence,
            authApi.browserSessionPersistence,
          ],
        });
        return { app, auth, authApi };
      })
      .catch((err) => {
        authPromise = null; // allow a retry (e.g. flaky network while loading the chunk)
        throw err;
      });
  }
  return authPromise;
}

/** Resolves to `{ db, firestoreApi }` or `null`. Only account creation needs Firestore. */
export function getFirebaseFirestore() {
  if (!firebaseConfigured) return Promise.resolve(null);
  if (!firestorePromise) {
    firestorePromise = Promise.all([getFirebaseAuth(), import('firebase/firestore')])
      .then(([fb, firestoreApi]) => ({ db: firestoreApi.getFirestore(fb.app), firestoreApi }))
      .catch((err) => {
        firestorePromise = null;
        throw err;
      });
  }
  return firestorePromise;
}
