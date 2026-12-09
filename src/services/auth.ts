import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './supabase';

export interface AuthUser {
  id: string;
  email: string | null;
  displayName: string;
}

export type AuthActionResult =
  | { ok: true; user: AuthUser | null; needsEmailVerification?: boolean }
  | { ok: false; reason: 'not_configured' | 'error'; message: string };

export function mapSupabaseUser(user: User | null): AuthUser | null {
  if (!user) return null;
  const metaName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : typeof user.user_metadata?.name === 'string'
        ? user.user_metadata.name.trim()
        : '';
  const emailPrefix = user.email ? user.email.split('@')[0] : '';
  const displayName = metaName || emailPrefix || 'Founder';

  return {
    id: user.id,
    email: user.email ?? null,
    displayName,
  };
}

export async function getCurrentAuthUser(): Promise<AuthUser | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) return null;
    return mapSupabaseUser(data.user);
  } catch {
    return null;
  }
}

export function subscribeAuthState(
  onChange: (user: AuthUser | null) => void,
): () => void {
  if (!isSupabaseConfigured || !supabase) {
    return () => {};
  }

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    onChange(mapSupabaseUser(session?.user ?? null));
  });

  return () => {
    subscription.unsubscribe();
  };
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      reason: 'not_configured',
      message: 'Chưa cấu hình Supabase (.env).',
    };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return { ok: false, reason: 'error', message: error.message };
    }
    return { ok: true, user: mapSupabaseUser(data.user) };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Lỗi đăng nhập.',
    };
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string,
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      reason: 'not_configured',
      message: 'Chưa cấu hình Supabase (.env).',
    };
  }

  try {
    const cleanName = displayName?.trim();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: cleanName
        ? { data: { full_name: cleanName.slice(0, 80) } }
        : undefined,
    });
    if (error) {
      return { ok: false, reason: 'error', message: error.message };
    }
    return {
      ok: true,
      user: mapSupabaseUser(data.user),
      needsEmailVerification: Boolean(data.user && !data.session),
    };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Lỗi đăng ký.',
    };
  }
}

export async function signInWithGoogle(): Promise<AuthActionResult> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      reason: 'not_configured',
      message: 'Chưa cấu hình Supabase (.env).',
    };
  }

  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) {
      return { ok: false, reason: 'error', message: error.message };
    }
    return { ok: true, user: null };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Lỗi đăng nhập Google.',
    };
  }
}

export async function signOut(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    await supabase.auth.signOut();
  } catch {
    // Ignore network errors on sign out
  }
}
