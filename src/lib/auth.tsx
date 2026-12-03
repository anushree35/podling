import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type React from 'react';

import { supabase } from './supabase';

type Auth = {
  ready: boolean;
  session: Session | null;
  linkError: string | null;
  sendLink: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const g = globalThis as { __podAuthCtx?: React.Context<Auth | null> };
const Ctx = (g.__podAuthCtx ??= createContext<Auth | null>(null));

/** Sign-in links bring you back into the app (tokens arrive after # or ?). */
function readLink(url: string) {
  const p = new URLSearchParams(url.split('#')[1] ?? url.split('?')[1] ?? '');
  return { access: p.get('access_token'), refresh: p.get('refresh_token'), error: p.get('error_description') };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!supabase);
  const [session, setSession] = useState<Session | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const handle = async (url: string | null) => {
      if (!url) return;
      const { access, refresh, error } = readLink(url);
      if (error) setLinkError(error.replace(/\+/g, ' '));
      if (!access || !refresh) return;
      const { error: e } = await client.auth.setSession({ access_token: access, refresh_token: refresh });
      setLinkError(e ? e.message : null);
    };
    Linking.getInitialURL().then(handle);
    const sub = Linking.addEventListener('url', ({ url }) => handle(url));
    return () => sub.remove();
  }, []);

  const value = useMemo<Auth>(
    () => ({
      ready,
      session,
      linkError,
      sendLink: async (email) => {
        if (!supabase) throw new Error('Sync isn’t set up yet. You’re using demo mode.');
        setLinkError(null);
        const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { emailRedirectTo: Linking.createURL('sign-in') } });
        if (error) throw error;
      },
      verifyCode: async (email, code) => {
        if (!supabase) throw new Error('Sync isn’t set up yet.');
        const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
        if (error) throw error;
      },
      signOut: async () => {
        await supabase?.auth.signOut();
      },
    }),
    [ready, session, linkError],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): Auth {
  const a = useContext(Ctx);
  if (!a) throw new Error('useAuth must be used inside AuthProvider');
  return a;
}
