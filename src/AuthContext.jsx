import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { firebaseConfigured, getFirebaseAuth, getFirebaseFirestore } from './firebase';

// Firebase (~160 KB gzip) is only downloaded when it can matter:
//  (a) on an account route, or
//  (b) when this browser has signed in before (SESSION_FLAG, set on sign-in, cleared on sign-out).
// Anonymous visitors on every other page never load it.
const SESSION_FLAG = 'vg_session';
const ACCOUNT_ROUTES = ['/login', '/account'];

const isAccountRoute = (pathname) =>
  ACCOUNT_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));

function readSessionFlag() {
  try {
    return window.localStorage.getItem(SESSION_FLAG) === '1';
  } catch {
    return false;
  }
}

function writeSessionFlag(signedIn) {
  try {
    if (signedIn) window.localStorage.setItem(SESSION_FLAG, '1');
    else window.localStorage.removeItem(SESSION_FLAG);
  } catch {
    /* storage unavailable (private mode): Firebase then only loads on /login */
  }
}

const AuthContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

/** Must be rendered inside the Router (it reads the current path). */
export function AuthProvider({ children }) {
  const { pathname } = useLocation();
  const shouldStart = firebaseConfigured && (isAccountRoute(pathname) || readSessionFlag());

  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(shouldStart);
  const startedRef = useRef(null); // Promise<fb|null> once Firebase has been requested
  const unsubscribeRef = useRef(null);

  const ensureFirebase = useCallback(() => {
    if (!startedRef.current) {
      setAuthLoading(true);
      startedRef.current = getFirebaseAuth()
        .then((fb) => {
          if (!fb) {
            setAuthLoading(false);
            return null;
          }
          unsubscribeRef.current = fb.authApi.onAuthStateChanged(fb.auth, (user) => {
            setCurrentUser(user);
            setAuthLoading(false);
            writeSessionFlag(Boolean(user));
          });
          return fb;
        })
        .catch((err) => {
          console.error('Could not load sign-in:', err);
          startedRef.current = null;
          setAuthLoading(false);
          throw err;
        });
    }
    return startedRef.current;
  }, []);

  useEffect(() => {
    if (shouldStart) ensureFirebase().catch(() => {});
  }, [shouldStart, ensureFirebase]);

  useEffect(() => () => unsubscribeRef.current?.(), []);

  const value = useMemo(
    () => ({
      currentUser,
      authLoading,
      firebaseConfigured,
      async createAccount({ email, password, profile }) {
        const fb = await ensureFirebase();
        const store = await getFirebaseFirestore();
        if (!fb || !store) throw new Error('Firebase is not configured yet.');
        const { authApi, auth } = fb;
        const { db, firestoreApi } = store;

        const credential = await authApi.createUserWithEmailAndPassword(auth, email, password);
        writeSessionFlag(true);
        const firstName = profile.firstName.trim();
        const lastName = profile.lastName.trim();
        const displayName = [firstName, lastName].filter(Boolean).join(' ');
        const cleanProfile = {
          firstName,
          lastName,
          displayName,
          email: email.trim().toLowerCase(),
          phone: profile.phone.trim(),
          addressLine1: profile.addressLine1.trim(),
          addressLine2: profile.addressLine2.trim(),
          city: profile.city.trim(),
          state: profile.state.trim(),
          postalCode: profile.postalCode.trim(),
          promoOptIn: profile.promoOptIn,
          createdAt: firestoreApi.serverTimestamp(),
          updatedAt: firestoreApi.serverTimestamp(),
        };

        if (displayName) {
          await authApi.updateProfile(credential.user, { displayName });
          setCurrentUser(credential.user);
        }

        await firestoreApi.setDoc(firestoreApi.doc(db, 'users', credential.user.uid), cleanProfile);
        return credential.user;
      },
      async login(email, password) {
        const fb = await ensureFirebase();
        if (!fb) throw new Error('Firebase is not configured yet.');
        const credential = await fb.authApi.signInWithEmailAndPassword(fb.auth, email, password);
        writeSessionFlag(true);
        return credential.user;
      },
      async logout() {
        writeSessionFlag(false);
        if (!startedRef.current) {
          setCurrentUser(null);
          return;
        }
        const fb = await startedRef.current.catch(() => null);
        if (fb) await fb.authApi.signOut(fb.auth);
        setCurrentUser(null);
      },
      async resetPassword(email) {
        const fb = await ensureFirebase();
        if (!fb) throw new Error('Firebase is not configured yet.');
        await fb.authApi.sendPasswordResetEmail(fb.auth, email);
      },
    }),
    [authLoading, currentUser, ensureFirebase]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
