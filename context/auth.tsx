import React, { createContext, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'tobactrak_jwt';
const AGE_GATE_KEY = 'tobactrak_age_confirmed';

const API_BASE = 'https://app.tobactrak.com';

interface AuthContextType {
  token: string | null;
  ageConfirmed: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ error?: string }>;
  register: (name: string, email: string, password: string) => Promise<{ error?: string }>;
  logout: () => Promise<void>;
  confirmAge: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStoredAuth() {
      try {
        const [storedToken, storedAge] = await Promise.all([
          SecureStore.getItemAsync(TOKEN_KEY),
          SecureStore.getItemAsync(AGE_GATE_KEY),
        ]);
        if (storedToken) setToken(storedToken);
        if (storedAge === 'true') setAgeConfirmed(true);
      } catch {
        // SecureStore unavailable — continue without stored auth
      } finally {
        setLoading(false);
      }
    }
    loadStoredAuth();
  }, []);

  async function login(email: string, password: string) {
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) return { error: data.error || 'Login failed' };
      await SecureStore.setItemAsync(TOKEN_KEY, data.token);
      setToken(data.token);
      return {};
    } catch {
      return { error: 'Network error — check your connection' };
    }
  }

  async function register(name: string, email: string, password: string) {
    try {
      const res = await fetch(`${API_BASE}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) return { error: data.error || 'Registration failed' };
      await SecureStore.setItemAsync(TOKEN_KEY, data.token);
      setToken(data.token);
      return {};
    } catch {
      return { error: 'Network error — check your connection' };
    }
  }

  async function logout() {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setToken(null);
  }

  async function confirmAge() {
    await SecureStore.setItemAsync(AGE_GATE_KEY, 'true');
    setAgeConfirmed(true);
  }

  return (
    <AuthContext.Provider value={{ token, ageConfirmed, loading, login, register, logout, confirmAge }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
