import { useState, useEffect } from 'react';
import { supabase, cloudEnabled } from './supabase';

export function useAuth() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!cloudEnabled) { setSession({ userId: 'local', email: 'На этом устройстве' }); setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ? { userId: data.session.user.id, email: data.session.user.email ?? '' } : null);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(
        newSession ? { userId: newSession.user.id, email: newSession.user.email ?? '' } : null,
      );
    });
    return () => subscription.unsubscribe();
  }, []);

  return { session, loading };
}

export interface SessionInfo {
  userId: string;
  email: string;
}

export async function signUp(email: string, password: string) {
  return supabase.auth.signUp({ email, password });
}

export async function signIn(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signOut() {
  return supabase.auth.signOut();
}
