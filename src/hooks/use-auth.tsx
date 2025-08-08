
"use client";

import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import type { User } from '@/lib/types';

const AUTH_STORAGE_KEY = 'taskmaestro-user';
const USERS_STORAGE_KEY = 'taskmaestro-data-users'; // Key to access the user list

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const storedUser = localStorage.getItem(AUTH_STORAGE_KEY);
      if (storedUser) {
        setUser(JSON.parse(storedUser));
      }
    } catch (error) {
      console.error("Failed to parse user from localStorage", error);
    } finally {
      setLoading(false);
    }
  }, []);

  const signIn = async (email: string, password: string) => {
    // CRITICAL FIX: Read the user list directly from Local Storage, not from initial data.
    const storedUsers = localStorage.getItem(USERS_STORAGE_KEY);
    const allUsers: User[] = storedUsers ? JSON.parse(storedUsers) : [];
    
    const foundUser = allUsers.find(u => u.email === email);

    if (!foundUser) {
        throw new Error("Tên đăng nhập hoặc mật khẩu không đúng.");
    }
    
    // This is a mock authentication check.
    if (foundUser.password !== password) {
        throw new Error("Tên đăng nhập hoặc mật khẩu không đúng.");
    }
    
    // Don't store the password in the user object that gets saved.
    const { password: _, ...userToSave } = foundUser;

    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(userToSave));
    setUser(userToSave);
  };

  const signOut = async () => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setUser(null);
  };

  const value = { user, loading, signIn, signOut };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
