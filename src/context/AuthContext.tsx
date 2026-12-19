import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { ADMIN_EMAIL, LIMITS, sanitizeHttpsUrl, type EducationLevel, type UserProfile } from '../types';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, displayName: string, level: EducationLevel) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<string>;
  resendVerificationEmail: () => Promise<void>;
  logout: () => Promise<void>;
  updateUserProfile: (patch: Partial<Pick<UserProfile, 'displayName' | 'educationLevel' | 'subjects' | 'bio'>>) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function makeFallbackProfile(fbUser: User): UserProfile {
  return {
    uid: fbUser.uid,
    displayName: (fbUser.displayName || fbUser.email?.split('@')[0] || 'Learner').slice(0, LIMITS.displayNameMax),
    avatarUrl: sanitizeHttpsUrl(fbUser.photoURL || ''),
    educationLevel: 'university',
    subjects: ['Mathematics'],
    bio: '',
    role: 'student',
    badges: [],
    isVerified: false,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const loadOrCreateProfile = useCallback(async (fbUser: User) => {
    const emailIsVerifiedAdmin =
      fbUser.emailVerified && fbUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

    let adminDocExists = false;
    try {
      const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
      adminDocExists = adminSnap.exists();
    } catch {
      adminDocExists = false;
    }
    setIsAdmin(emailIsVerifiedAdmin || adminDocExists);

    const profileRef = doc(db, 'users', fbUser.uid);
    try {
      const snap = await getDoc(profileRef);
      if (snap.exists()) {
        const d = snap.data();
        setProfile({
          uid: fbUser.uid,
          displayName: String(d.displayName || fbUser.displayName || 'Learner'),
          avatarUrl: String(d.avatarUrl || ''),
          educationLevel: (d.educationLevel || 'university') as EducationLevel,
          subjects: Array.isArray(d.subjects) ? d.subjects.map(String) : [],
          bio: String(d.bio || ''),
          role: (d.role || 'student') as UserProfile['role'],
          badges: Array.isArray(d.badges) ? d.badges.map(String) : [],
          isVerified: Boolean(d.isVerified),
        });
      } else if (fbUser.emailVerified) {
        const initial: UserProfile = makeFallbackProfile(fbUser);
        await setDoc(profileRef, {
          uid: initial.uid,
          displayName: initial.displayName,
          avatarUrl: initial.avatarUrl,
          educationLevel: initial.educationLevel,
          subjects: initial.subjects,
          bio: initial.bio,
          role: 'student',
          badges: [],
          isVerified: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setProfile(initial);
      } else {
        setProfile(makeFallbackProfile(fbUser));
      }

      // Isolate PII strictly inside users/{uid}/private/profile
      if (fbUser.email) {
        try {
          await setDoc(
            doc(db, 'users', fbUser.uid, 'private', 'profile'),
            { email: fbUser.email.slice(0, 254), updatedAt: serverTimestamp() },
            { merge: true }
          );
        } catch {
          // Non-fatal if offline or rules reject unverified write
        }
      }
    } catch (error) {
      console.warn('Could not sync profile:', error);
      setProfile(makeFallbackProfile(fbUser));
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (fbUser) {
        await loadOrCreateProfile(fbUser);
      } else {
        setProfile(null);
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadOrCreateProfile]);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(auth, provider);
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const registerWithEmail = useCallback(
    async (email: string, password: string, displayName: string, level: EducationLevel) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const safeName = displayName.trim().slice(0, LIMITS.displayNameMax) || 'Learner';
      await updateProfile(cred.user, { displayName: safeName });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Ignore rate-limit or disabled email template errors during registration
      }
      setProfile({
        uid: cred.user.uid,
        displayName: safeName,
        avatarUrl: '',
        educationLevel: level,
        subjects: ['Mathematics'],
        bio: '',
        role: 'student',
        badges: [],
        isVerified: false,
      });
    },
    []
  );

  // Neutral confirmation message protects against account enumeration
  const requestPasswordReset = useCallback(async (email: string): Promise<string> => {
    const cleanEmail = email.trim();
    try {
      await sendPasswordResetEmail(auth, cleanEmail, {
        url: window.location.origin,
      });
    } catch {
      // Intentionally swallow user-not-found / enumeration leaks and return neutral message
    }
    return 'If an account matches that email address, a password reset link has been sent. Please check your inbox and spam folder.';
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const updateUserProfile = useCallback(
    async (patch: Partial<Pick<UserProfile, 'displayName' | 'educationLevel' | 'subjects' | 'bio'>>) => {
      if (!user || !profile) return;
      const path = `users/${user.uid}`;
      const next: UserProfile = {
        ...profile,
        displayName: (patch.displayName ?? profile.displayName).trim().slice(0, LIMITS.displayNameMax) || 'Learner',
        educationLevel: patch.educationLevel ?? profile.educationLevel,
        subjects: (patch.subjects ?? profile.subjects).slice(0, LIMITS.subjectsMax),
        bio: (patch.bio ?? profile.bio).trim().slice(0, LIMITS.bioMax),
      };
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: next.displayName,
          educationLevel: next.educationLevel,
          subjects: next.subjects,
          bio: next.bio,
          updatedAt: serverTimestamp(),
        });
        setProfile(next);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, profile]
  );

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      await loadOrCreateProfile(auth.currentUser);
    }
  }, [loadOrCreateProfile]);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        isAdmin,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        requestPasswordReset,
        resendVerificationEmail,
        logout,
        updateUserProfile,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
