import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Supabase environment variables are missing! ' +
    'Please copy .env.example to .env and fill in your Supabase URL and Anon Key.'
  );
}

// Initialize with empty strings as fallbacks so that Vite still loads without crashing,
// but operations will naturally fail with clear configuration warnings.
export const supabase = createClient(
  supabaseUrl || 'https://placeholder-url.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key',
  {
    auth: {
      storageKey: 'student-portal-auth-v2', // Custom key to bypass Web Locks deadlock
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true
    }
  }
);
