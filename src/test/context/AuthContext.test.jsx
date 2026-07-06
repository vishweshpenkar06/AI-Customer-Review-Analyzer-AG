import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from '../../context/AuthContext';

// Mock the API module
vi.mock('../../services/api', () => ({
  authAPI: {
    signup: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    me: vi.fn(),
    update: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
  },
  reviewsAPI: {
    list: vi.fn().mockResolvedValue({ reviews: [] }),
    add: vi.fn(),
    delete: vi.fn(),
    deleteAll: vi.fn(),
  },
  analysesAPI: {
    list: vi.fn().mockResolvedValue({ analyses: [] }),
    add: vi.fn(),
    bulkAdd: vi.fn(),
  },
  geminiAPI: {
    analyze: vi.fn(),
    briefing: vi.fn(),
    draft: vi.fn(),
    chat: vi.fn(),
    custom: vi.fn(),
    testKey: vi.fn(),
  },
}));

import { authAPI } from '../../services/api';

const wrapper = ({ children }) => <AuthProvider>{children}</AuthProvider>;

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('starts with no user', () => {
    authAPI.me.mockRejectedValue(new Error('Not authenticated'));
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.user).toBeNull();
  });

  it('signup creates a user', async () => {
    const mockUser = { id: '1', email: 'test@example.com', businessName: 'Test Biz' };
    authAPI.signup.mockResolvedValue({ user: mockUser, token: 'mock-token' });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.signup({ email: 'test@example.com', password: '123456', businessName: 'Test Biz' });
    });

    expect(result.current.user).toEqual(mockUser);
    expect(localStorage.getItem('reviewiq_token')).toBe('mock-token');
  });

  it('login works with existing user', async () => {
    const mockUser = { id: '1', email: 'test@example.com', businessName: 'Test Biz' };
    authAPI.login.mockResolvedValue({ user: mockUser, token: 'mock-token' });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.login({ email: 'test@example.com', password: '123456' });
    });

    expect(result.current.user).toEqual(mockUser);
  });

  it('login fails with wrong credentials', async () => {
    authAPI.login.mockRejectedValue(new Error('Invalid email or password'));

    const { result } = renderHook(() => useAuth(), { wrapper });

    let loginResult;
    await act(async () => {
      loginResult = await result.current.login({ email: 'wrong@example.com', password: '123456' });
    });

    expect(loginResult.error).toBe('Invalid email or password');
    expect(result.current.user).toBeNull();
  });

  it('logout clears user', async () => {
    const mockUser = { id: '1', email: 'test@example.com' };
    authAPI.login.mockResolvedValue({ user: mockUser, token: 'mock-token' });
    authAPI.logout.mockResolvedValue({});

    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.login({ email: 'test@example.com', password: '123456' });
    });

    expect(result.current.user).toEqual(mockUser);

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.user).toBeNull();
    expect(localStorage.getItem('reviewiq_token')).toBeNull();
  });

  it('updateUser modifies user data', async () => {
    const mockUser = { id: '1', email: 'test@example.com', businessName: 'Old Name' };
    const updatedUser = { id: '1', email: 'test@example.com', businessName: 'New Name', industry: 'Restaurant' };
    
    authAPI.login.mockResolvedValue({ user: mockUser, token: 'mock-token' });
    authAPI.update.mockResolvedValue({ user: updatedUser });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await act(async () => {
      await result.current.login({ email: 'test@example.com', password: '123456' });
    });

    await act(async () => {
      await result.current.updateUser({ businessName: 'New Name', industry: 'Restaurant' });
    });

    expect(result.current.user.businessName).toBe('New Name');
  });

  it('restores user from token on mount', async () => {
    const mockUser = { id: '1', email: 'stored@example.com', businessName: 'Stored Biz' };
    localStorage.setItem('reviewiq_token', 'existing-token');
    authAPI.me.mockResolvedValue({ user: mockUser });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.user).toEqual(mockUser);
  });
});
