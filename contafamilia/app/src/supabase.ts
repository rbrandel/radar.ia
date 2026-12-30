import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export const supabase = url && publishableKey?.startsWith('sb_publishable_')
  ? createClient(url, publishableKey, {
      auth: {
        storage: window.sessionStorage,
        detectSessionInUrl: new URL(window.location.href).searchParams.get('flow') === 'recover',
      },
    })
  : null;
