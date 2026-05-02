// src/hooks/useAuth.tsx
// React context + hook for authentication state.

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import {
  getStoredUser,
  signInWithGoogle,
  signOut,
  configureGoogleSignIn,
  getGoogleSignInError,
  type HumanityUser,
} from '../services/auth';

interface AuthContextValue {
  user: HumanityUser | null;
  loading: boolean;
  error: string | null;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser]     = useState<HumanityUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState<string | null>(null);

  useEffect(() => {
    configureGoogleSignIn();
    // Restore session from storage
    getStoredUser().then(u => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  const login = async () => {
    setError(null);
    setLoading(true);
    try {
      const u = await signInWithGoogle();
      setUser(u);
    } catch (e) {
      setError(getGoogleSignInError(e));
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    await signOut();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
