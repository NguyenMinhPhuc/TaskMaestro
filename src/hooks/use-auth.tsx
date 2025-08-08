
"use client";

import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import type { User } from '@/lib/types';
import { auth } from '@/lib/firebase';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut as firebaseSignOut } from 'firebase/auth';
import { useData } from './use-data';


interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true); // Always start as true
  const { users, loading: dataLoading } = useData();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // User is signed in, but we need to wait for Firestore data
        if (!dataLoading && users.length > 0) {
          const matchedUser = users.find(u => u.email === firebaseUser.email);
          setUser(matchedUser || null);
          if (!matchedUser) {
             console.error("User authenticated with Firebase, but not found in Firestore user list.");
          }
          setLoading(false); // Stop loading only after user data is processed
        }
        // If data is still loading, the `dataLoading` change will trigger the other useEffect
      } else {
        // User is signed out
        setUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [dataLoading, users]); // Depend on dataLoading and users to re-evaluate

  const signIn = async (email: string, password: string) => {
    try {
        setLoading(true);
        await signInWithEmailAndPassword(auth, email, password);
        // The onAuthStateChanged listener will handle setting the user state and final loading state
    } catch(error: any) {
         setLoading(false);
         if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
            throw new Error("Tên đăng nhập hoặc mật khẩu không đúng.");
        }
        throw new Error("Đã xảy ra lỗi không mong muốn khi đăng nhập.");
    }
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    setUser(null);
  };

  const value = { user, loading, signIn, signOut };
  
  // Show a loading screen while either Firebase auth is initializing or our data is loading.
  const showLoadingScreen = loading || dataLoading;

  return <AuthContext.Provider value={value}>
    {showLoadingScreen ? (
       <div className="min-h-screen flex items-center justify-center bg-background">
            <div className="flex flex-col items-center gap-4">
                <svg className="animate-spin h-8 w-8 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <p className="text-muted-foreground">Đang tải dữ liệu người dùng...</p>
            </div>
        </div>
    ) : children}
  </AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
