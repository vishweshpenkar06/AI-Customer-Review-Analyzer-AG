import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { AuthProvider, useAuth } from '../../context/AuthContext';

const wrapper = ({ children }) => <AuthProvider>{children}</AuthProvider>;

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts with no user', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.user).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it('signup creates a user', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    act(() => {
      result.current.signup({ email: 'test@example.com', password: '123456', businessName: 'Test Biz' });
    });

    expect(result.current.user).not.toBeNull();
    expect(result.current.user.email).toBe('test@example.com');
    expect(result.current.user.businessName).toBe('Test Biz');
    expect(result.current.user.subscriptionTier).toBe('free');
    expect(result.current.user.onboardingComplete).toBe(false);
  });

  it('login works with existing user', () => {
    // Pre-populate localStorage (simulating existing account)
    localStorage.setItem('reviewiq_user', JSON.stringify({
      id: 'existing-id', email: 'test@example.com', businessName: 'Test Biz',
      subscriptionTier: 'free', onboardingComplete: false,
    }));

    const { result } = renderHook(() => useAuth(), { wrapper });

    // On mount, user is restored from localStorage
    expect(result.current.user).not.toBeNull();

    // Logout
    act(() => {
      result.current.logout();
    });
    expect(result.current.user).toBeNull();

    // Re-store the user in localStorage (simulating another user or page reload)
    localStorage.setItem('reviewiq_user', JSON.stringify({
      id: 'existing-id', email: 'test@example.com', businessName: 'Test Biz',
      subscriptionTier: 'free', onboardingComplete: false,
    }));

    // Login
    act(() => {
      const loginResult = result.current.login({ email: 'test@example.com', password: '123456' });
      expect(loginResult.user).toBeDefined();
    });

    expect(result.current.user).not.toBeNull();
    expect(result.current.user.email).toBe('test@example.com');
  });

  it('login fails with wrong email', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    act(() => {
      result.current.signup({ email: 'test@example.com', password: '123456' });
    });

    act(() => {
      result.current.logout();
    });

    const loginResult = result.current.login({ email: 'wrong@example.com', password: '123456' });
    expect(loginResult.error).toBeDefined();
  });

  it('login fails with no account', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    const loginResult = result.current.login({ email: 'nobody@example.com', password: '123456' });
    expect(loginResult.error).toBeDefined();
  });

  it('logout clears user', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    act(() => {
      result.current.signup({ email: 'test@example.com', password: '123456' });
    });

    expect(result.current.user).not.toBeNull();

    act(() => {
      result.current.logout();
    });

    expect(result.current.user).toBeNull();
  });

  it('updateUser modifies user data', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    act(() => {
      result.current.signup({ email: 'test@example.com', password: '123456', businessName: 'Old Name' });
    });

    act(() => {
      result.current.updateUser({ businessName: 'New Name', industry: 'Restaurant' });
    });

    expect(result.current.user.businessName).toBe('New Name');
    expect(result.current.user.industry).toBe('Restaurant');
  });

  it('persists user to localStorage', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    act(() => {
      result.current.signup({ email: 'test@example.com', password: '123456', businessName: 'Persist Test' });
    });

    const stored = JSON.parse(localStorage.getItem('reviewiq_user'));
    expect(stored).not.toBeNull();
    expect(stored.businessName).toBe('Persist Test');
  });

  it('restores user from localStorage on mount', () => {
    localStorage.setItem('reviewiq_user', JSON.stringify({
      id: 'test-id', email: 'stored@example.com', businessName: 'Stored Biz',
      subscriptionTier: 'pro', onboardingComplete: true,
    }));

    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.user).not.toBeNull();
    expect(result.current.user.email).toBe('stored@example.com');
  });
});
