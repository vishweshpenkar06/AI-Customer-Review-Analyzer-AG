// Updated AuthContext with API integration
import { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('reviewiq_token');
    if (token) {
      authAPI.me()
        .then(({ user }) => setUser(user))
        .catch(() => localStorage.removeItem('reviewiq_token'))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const signup = async ({ email, password, businessName, industry, location }) => {
    try {
      const { user, token } = await authAPI.signup({ email, password, businessName, industry, location });
      localStorage.setItem('reviewiq_token', token);
      setUser(user);
      return { user };
    } catch (err) {
      return { error: err.message };
    }
  };

  const login = async ({ email, password }) => {
    try {
      const { user, token } = await authAPI.login({ email, password });
      localStorage.setItem('reviewiq_token', token);
      setUser(user);
      return { user };
    } catch (err) {
      return { error: err.message };
    }
  };

  const logout = async () => {
    try {
      await authAPI.logout();
    } finally {
      localStorage.removeItem('reviewiq_token');
      setUser(null);
    }
  };

  const updateUser = async (updates) => {
    try {
      const { user: updated } = await authAPI.update(updates);
      setUser(prev => ({ ...prev, ...updated }));
      return true;
    } catch (err) {
      console.error('Update failed:', err);
      return false;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, signup, login, logout, updateUser }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
