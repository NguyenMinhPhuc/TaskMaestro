
"use client";

import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { auth, db } from '@/lib/firebase';
import { User as FirebaseAuthUser, onIdTokenChanged, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import type { User as AppUser } from '@/lib/types';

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
        // Using onSnapshot to keep user data fresh
        const unsubUser = onSnapshot(userRef, (doc) => {
             if (doc.exists()) {
                setAppUser({ id: doc.id, ...doc.data() } as AppUser);
            } else {
                console.log("No such user document!");
                setAppUser(null); // No app user profile found
            }
        });
        setLoading(false);
        return () => unsubUser();

      } else {
        // User is signed out
        setAppUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);


  const signIn = async (email: string, password: string) => {
    setLoading(true);
    try {
        await signInWithEmailAndPassword(auth, email, password);
        // onIdTokenChanged will handle setting the user state upon successful sign-in
        return { success: true };
    } catch(error: any) {
        let errorMessage = 'Đã xảy ra lỗi không mong muốn.';
        switch (error.code) {
            case 'auth/user-not-found':
            case 'auth/wrong-password':
            case 'auth/invalid-credential':
                errorMessage = 'Tên đăng nhập hoặc mật khẩu không đúng.';
                break;
            case 'auth/invalid-email':
                errorMessage = 'Địa chỉ email không hợp lệ.';
                break;
            case 'auth/user-disabled':
                errorMessage = 'Tài khoản này đã bị vô hiệu hóa.';
                break;
        }
        setLoading(false);
        return { success: false, error: errorMessage };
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
