import { create } from 'zustand';
import {
  GoogleAuthProvider,
  deleteUser,
  getRedirectResult,
  onAuthStateChanged,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, firebaseConfigured } from '../firebase';
import { syncUserProfile, resolveCustomUid, updateDisplayNameDocs } from '../services/users';
import { goOfflineOnLogout, startPresence, stopPresence, removePresenceNode } from '../services/presence';
import { deleteFriendshipData } from '../services/friends';
import { recordAuthFailure } from '../lib/setupCheck';
import { TEST_MODE, TEST_PROFILE, TEST_USER } from '../lib/testMode';
import type { UserProfile } from '../types';

interface AuthState {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: User | null;
  profile: UserProfile | null;
  error: string | null;
  busy: boolean;
  init: () => void;
  signIn: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  clearError: () => void;
}

let initialised = false;

export const useAuth = create<AuthState>((set, get) => ({
  status: 'loading',
  user: null,
  profile: null,
  error: null,
  busy: false,

  init: () => {
    if (initialised) return;
    initialised = true;

    // TEMPORARY testing mode: start with a local test session, no Google sign-in.
    if (TEST_MODE) {
      set({ status: 'signedIn', user: TEST_USER, profile: TEST_PROFILE, error: null });
      return;
    }
    if (!firebaseConfigured) {
      set({
        status: 'signedOut',
        error: 'Firebase is not configured. Add your project values to the .env file.',
      });
      return;
    }

    // Completes a redirect-based sign-in (Android WebView path).
    getRedirectResult(auth).catch((err) => {
      console.warn('[auth] redirect result', err);
      const code = (err as { code?: string }).code ?? '';
      if (code) {
        recordAuthFailure(code, err instanceof Error ? err.message : String(err));
        set({ error: readableAuthError(err) });
      }
    });

    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        stopPresence();
        set({ status: 'signedOut', user: null, profile: null });
        return;
      }
      set({ status: 'signedIn', user, error: null });
      (async () => { try { const t = await user.getIdToken(); await fetch("https://devil-game-hub-api.rngamingyt01.workers.dev/sync", { method: "POST", headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ displayName: user.displayName, photoUrl: user.photoURL }) }); } catch (e) { console.error("[backend] /me failed", e); } })();
      const profile = await syncUserProfile(user);
      startPresence(user);
      set({ profile });
    });
  },

  signIn: async () => {
    if (TEST_MODE) {
      set({ status: 'signedIn', user: TEST_USER, profile: TEST_PROFILE, error: null });
      return;
    }
    if (!firebaseConfigured) {
      set({ error: 'Firebase is not configured. Add your project values to the .env file.' });
      return;
    }
    set({ busy: true, error: null });
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      // Always use redirect flow so Google account selection happens in the same tab.
      await signInWithRedirect(auth, provider);
      return;
    } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr) {
          set({ error: reportFailure(redirectErr) });
          return;
        }
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        set({ busy: false });
        return;
      }
      set({ error: reportFailure(err) });
    } finally {
      set({ busy: false });
    }
  },

  signOutUser: async () => {
    // In test mode the local session stays active, so the site stays usable.
    if (TEST_MODE) {
      set({ status: 'signedIn', user: TEST_USER, profile: TEST_PROFILE });
      return;
    }
    const user = get().user;
    if (user) await goOfflineOnLogout(user.uid);
    await signOut(auth);
    set({ status: 'signedOut', user: null, profile: null });
  },

  updateDisplayName: async (name: string) => {
    const { user, profile } = get();
    if (!user || !name.trim()) return;
    const clean = name.trim();
    if (TEST_MODE) {
      set({ profile: { ...(profile ?? TEST_PROFILE), displayName: clean } });
      return;
    }
    try {
      await updateProfile(user, { displayName: clean });
    } catch (err) {
      console.warn('[auth] Auth display name update failed', err);
    }
    const customUid = profile?.customUid ?? (await resolveCustomUid(user.uid));
    await updateDisplayNameDocs(user, clean, customUid);
    set({ profile: { ...(profile as UserProfile), displayName: clean, uid: user.uid, customUid } });
  },

  deleteAccount: async () => {
    const { user, profile } = get();
    if (!user) return;
    if (TEST_MODE) {
      set({ error: 'Account deletion is turned off in test mode. Set VITE_TEST_MODE=false first.' });
      return;
    }
    set({ busy: true, error: null });
    try {
      const customUid = profile?.customUid ?? (await resolveCustomUid(user.uid));
      await deleteFriendshipData(user.uid, customUid);
      await removePresenceNode(user.uid);
      await deleteUser(user);
      set({ status: 'signedOut', user: null, profile: null });
    } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      if (code === 'auth/requires-recent-login') {
        set({
          error: 'Please sign in again with Google, then delete the account. Firebase needs a recent login.',
        });
      } else {
        set({ error: err instanceof Error ? err.message : 'Failed to delete account.' });
      }
    } finally {
      set({ busy: false });
    }
  },

  clearError: () => set({ error: null }),
}));

function reportFailure(err: unknown): string {
  const code = (err as { code?: string }).code ?? '';
  recordAuthFailure(code || 'unknown', err instanceof Error ? err.message : String(err));
  return readableAuthError(err);
}

function readableAuthError(err: unknown): string {
  const code = (err as { code?: string }).code ?? '';
  const map: Record<string, string> = {
    'auth/popup-closed-by-user': 'Google sign-in was closed before it finished.',
    'auth/unauthorized-domain':
      'This domain is not authorised in Firebase. Add it under Authentication → Settings → Authorized domains, then open the setup check below for the exact host to copy.',
    'auth/network-request-failed': 'Network error. Check your connection and try again.',
    'auth/operation-not-allowed':
      'Google sign-in is not enabled for this Firebase project. Turn it on under Authentication → Sign-in method.',
    'auth/configuration-not-found':
      'Firebase has no web sign-in configuration for this project. Enable Google under Authentication → Sign-in method and check the Web App ID.',
    'auth/invalid-api-key':
      'Firebase rejected the API key. Copy the Web API key again from Project settings → General.',
    'auth/invalid-app-credential':
      'The Web App ID does not match this domain or project. Check VITE_FIREBASE_APP_ID and the Authorized domains list.',
    'auth/cancelled-popup-request': 'Another sign-in attempt is already open.',
  };
  if (map[code]) return map[code];
  return err instanceof Error ? err.message : 'Google sign-in failed.';
}
