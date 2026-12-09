import type { User } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetUser = vi.fn();
const mockSignInWithPassword = vi.fn();
const mockSignUp = vi.fn();
const mockSignInWithOAuth = vi.fn();
const mockSignOut = vi.fn();
const mockOnAuthStateChange = vi.fn(() => ({
  data: { subscription: { unsubscribe: vi.fn() } },
}));

const mockState = {
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getUser: mockGetUser,
      signInWithPassword: mockSignInWithPassword,
      signUp: mockSignUp,
      signInWithOAuth: mockSignInWithOAuth,
      signOut: mockSignOut,
      onAuthStateChange: mockOnAuthStateChange,
    },
  },
};

vi.mock('./supabase', () => ({
  get isSupabaseConfigured() {
    return mockState.isSupabaseConfigured;
  },
  get supabase() {
    return mockState.supabase;
  },
}));

import {
  getCurrentAuthUser,
  mapSupabaseUser,
  signInWithEmail,
  signInWithGoogle,
  signOut,
  signUpWithEmail,
} from './auth';

describe('Supabase Auth service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.isSupabaseConfigured = true;
    mockState.supabase = {
      auth: {
        getUser: mockGetUser,
        signInWithPassword: mockSignInWithPassword,
        signUp: mockSignUp,
        signInWithOAuth: mockSignInWithOAuth,
        signOut: mockSignOut,
        onAuthStateChange: mockOnAuthStateChange,
      },
    };
  });

  it('maps Supabase User metadata and email fallback cleanly', () => {
    expect(mapSupabaseUser(null)).toBeNull();
    expect(
      mapSupabaseUser({
        id: 'u1',
        email: 'minh@startup.vn',
        user_metadata: { full_name: 'Minh Nguyen' },
      } as unknown as User),
    ).toEqual({
      id: 'u1',
      email: 'minh@startup.vn',
      displayName: 'Minh Nguyen',
    });

    expect(
      mapSupabaseUser({
        id: 'u2',
        email: 'founder@zero.io',
        user_metadata: {},
      } as unknown as User),
    ).toEqual({
      id: 'u2',
      email: 'founder@zero.io',
      displayName: 'founder',
    });
  });

  it('handles signInWithEmail, signUpWithEmail, and unconfigured mode safely', async () => {
    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: { id: 'u1', email: 'a@b.com', user_metadata: {} } },
      error: null,
    });
    expect(await signInWithEmail(' a@b.com ', 'secret123')).toEqual({
      ok: true,
      user: { id: 'u1', email: 'a@b.com', displayName: 'a' },
    });

    mockSignUp.mockResolvedValueOnce({
      data: {
        user: {
          id: 'u2',
          email: 'new@b.com',
          user_metadata: { full_name: 'Linh' },
        },
        session: null,
      },
      error: null,
    });
    expect(await signUpWithEmail('new@b.com', 'secret123', 'Linh')).toEqual({
      ok: true,
      user: { id: 'u2', email: 'new@b.com', displayName: 'Linh' },
      needsEmailVerification: true,
    });

    mockState.isSupabaseConfigured = false;
    mockState.supabase = null as unknown as typeof mockState.supabase;
    expect(await signInWithEmail('a@b.com', 'secret123')).toMatchObject({
      ok: false,
      reason: 'not_configured',
    });
    expect(await signInWithGoogle()).toMatchObject({
      ok: false,
      reason: 'not_configured',
    });
    expect(await getCurrentAuthUser()).toBeNull();
    await expect(signOut()).resolves.toBeUndefined();
  });
});
