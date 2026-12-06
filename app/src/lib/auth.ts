/**
 * Accounts (Supabase). Everyone gets an anonymous account on first launch so the API can
 * tell users apart; adding an email later keeps progress across devices.
 * Without Supabase settings the app runs signed-out, which only works against a development API.
 */
import { createClient, type Session } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { setTokenProvider } from './api';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// Sessions live in the Keychain / Keystore on devices, and in localStorage on the web.
const keychain = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export const supabase =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          storage: Platform.OS === 'web' ? undefined : keychain,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;

setTokenProvider(async () => (await supabase?.auth.getSession())?.data.session?.access_token ?? null);

/** Makes sure there is a session, creating an anonymous account if needed. */
export async function ensureSession(): Promise<void> {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  if (!data.session) await supabase.auth.signInAnonymously();
}

/** Emails a 6-digit code. */
export async function sendCode(email: string): Promise<void> {
  const { error } = await supabase!.auth.signInWithOtp({ email });
  if (error) throw new Error(error.message);
}

/** Signs in with the emailed code. */
export async function verifyCode(email: string, code: string): Promise<void> {
  const { error } = await supabase!.auth.verifyOtp({ email, token: code, type: 'email' });
  if (error) throw new Error('That code is wrong or expired.');
}

/** Signs out and starts a fresh anonymous account. */
export async function signOut(): Promise<void> {
  await supabase?.auth.signOut();
  await ensureSession();
}

/** The current session, kept up to date. `email` is null for anonymous accounts. */
export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);
  return { userId: session?.user.id ?? null, email: session?.user.email || null };
}
