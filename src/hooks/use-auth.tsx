
"use client";

import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { auth, db } from '@/lib/firebase';
import { User as FirebaseAuthUser, onIdTokenChanged, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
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
        const userRef = doc(db, 'users', user.uid);
        
        // Use onSnapshot to listen for real-time updates to the user profile
        const unsubUser = onSnapshot(userRef, async (docSnapshot) => {
             if (docSnapshot.exists()) {
                setAppUser({ id: docSnapshot.id, ...docSnapshot.data() } as AppUser);
            } else {
                // This is the key fix: If the user exists in Auth but not in Firestore,
                // create a basic profile for them. This handles users created in the console.
                console.warn(`User profile not found for UID ${user.uid}. Creating one.`);
                const newUserProfile: Omit<AppUser, 'id'> = {
                    email: user.email!,
                    name: user.displayName || user.email!.split('@')[0],
                    username: user.email!.split('@')[0],
                    avatar: user.photoURL || `https://placehold.co/32x32.png`,
                    role: 'member',
                    groupIds: [],
                    managedGroupIds: [],
                };
                try {
                    await setDoc(userRef, newUserProfile);
                    // The onSnapshot listener will automatically pick up the new document
                    // and set the appUser state, so we don't need to call setAppUser here.
                } catch(error) {
                    console.error("Error creating user profile in Firestore:", error);
                    setAppUser(null); // Failed to create profile, treat as logged out
                }
            }
             setLoading(false);
        });
        
        return () => unsubUser();

      } else {
        // User is signed out
        setAppUser(null);
        setFirebaseUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);


  const signIn = async (email: string, password: string) => {
    // We don't set loading to true here because the onIdTokenChanged handles the loading state
    // for the entire authentication flow.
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
        return { success: false, error: errorMessage };
    }
  };

  const signOut = async () => {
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
