
"use client";

import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { auth, db } from '@/lib/firebase';
import { User as FirebaseAuthUser, onIdTokenChanged } from 'firebase/auth';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import type { User as AppUser } from '@/lib/types';
import { signInWithCustomToken } from 'firebase/auth';
import { signInWithEmail as serverSignIn } from '@/app/actions';

interface AuthContextType {
  firebaseUser: FirebaseAuthUser | null;
  appUser: AppUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string; }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseAuthUser | null>(null);
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        // User is signed in, see docs for a list of available properties
        // https://firebase.google.com/docs/reference/js/firebase.User
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          setAppUser({ id: userSnap.id, ...userSnap.data() } as AppUser);
        } else {
            console.log("No such user document!");
            setAppUser(null); // No app user profile found
        }
      } else {
        // User is signed out
        setAppUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Listen for changes to the user's profile document in real-time
  useEffect(() => {
      if(firebaseUser?.uid) {
          const unsub = onSnapshot(doc(db, "users", firebaseUser.uid), (doc) => {
              if (doc.exists()) {
                 setAppUser({ id: doc.id, ...doc.data() } as AppUser);
              }
          });
          return () => unsub();
      }
  }, [firebaseUser?.uid]);


  const signIn = async (email: string, password: string) => {
    setLoading(true);
    // This is a workaround for the demo to sign in using a server-side check
    // In a real app, you would use signInWithEmailAndPassword from the client SDK.
    try {
        const result = await serverSignIn(email, password);
        if(result.success && result.token) {
            await signInWithCustomToken(auth, result.token);
            // onIdTokenChanged will handle setting the user state
            return { success: true };
        }
        setLoading(false);
        return { success: false, error: result.error };
    } catch(e) {
        setLoading(false);
        return { success: false, error: "An unexpected error occurred." };
    }
  };

  const signOut = async () => {
    setLoading(true);
    await auth.signOut();
    // onIdTokenChanged will handle setting the user state to null
  };

  const value = { firebaseUser, appUser, loading, signIn, signOut };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
