import { createClient } from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
export const cloudEnabled = Boolean(url && key);
// Placeholder is never contacted in local mode; keeps existing typed API intact.
export const supabase = createClient(url && key ? url : 'https://local.invalid', url && key ? key : 'local-only', {
  auth: { persistSession: cloudEnabled, autoRefreshToken: cloudEnabled, detectSessionInUrl: cloudEnabled },
});
