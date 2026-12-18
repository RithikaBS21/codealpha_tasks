import { createContext, useContext, useState } from 'react';
import { api } from '../services/api';
import { STORAGE_KEYS } from '../utils/constants';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEYS.ADMIN_TOKEN) || null;
    } catch {
      return null;
    }
  });

  const [username, setUsername] = useState(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEYS.ADMIN_USER) || null;
    } catch {
      return null;
    }
  });

  const login = async (credentials) => {
    const res = await api.adminLogin(credentials);
    setToken(res.access_token);
    setUsername(res.username);
    try {
      sessionStorage.setItem(STORAGE_KEYS.ADMIN_TOKEN, res.access_token);
      sessionStorage.setItem(STORAGE_KEYS.ADMIN_USER, res.username);
    } catch {
      // Continue with in-memory token if sessionStorage is unavailable
    }
    return res;
  };

  const logout = async () => {
    if (token) {
      try {
        await api.adminLogout(token);
      } catch {
        // Clear local session regardless of network errors
      }
    }
    setToken(null);
    setUsername(null);
    try {
      sessionStorage.removeItem(STORAGE_KEYS.ADMIN_TOKEN);
      sessionStorage.removeItem(STORAGE_KEYS.ADMIN_USER);
    } catch {
      // Ignore
    }
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        username,
        isAuthenticated: Boolean(token),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
