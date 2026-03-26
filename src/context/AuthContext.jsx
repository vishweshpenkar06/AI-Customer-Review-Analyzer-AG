import { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem('reviewiq_user');
    if (stored) {
      try { setUser(JSON.parse(stored)); } catch {}
    }
    setLoading(false);
  }, []);

  const signup = ({ email, password, businessName, industry, location }) => {
    const newUser = {
      id: crypto.randomUUID(),
      email,
      businessName: businessName || 'My Business',
      industry: industry || 'Other',
      location: location || '',
      createdAt: new Date().toISOString(),
      subscriptionTier: 'free',
      onboardingComplete: false,
    };
    localStorage.setItem('reviewiq_user', JSON.stringify(newUser));
    setUser(newUser);
    return newUser;
  };

  const login = ({ email, password }) => {
    const stored = localStorage.getItem('reviewiq_user');
    if (!stored) return { error: 'No account found. Please sign up first.' };
    try {
      const u = JSON.parse(stored);
      if (u.email !== email) return { error: 'Invalid email or password.' };
      setUser(u);
      return { user: u };
    } catch {
      return { error: 'Login failed. Please try again.' };
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('reviewiq_user');
  };

  const updateUser = (updates) => {
    const updated = { ...user, ...updates };
    localStorage.setItem('reviewiq_user', JSON.stringify(updated));
    setUser(updated);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signup, login, logout, updateUser }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
