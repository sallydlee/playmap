import { createClient } from '@supabase/supabase-js';

// Set in app/.env.local for local dev and in Vercel's Environment Variables.
// The anon (publishable) key is meant to be public; row level security in
// the database decides who can write.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// null when the variables are missing, so the map still works without Supabase.
export const supabase = url && key ? createClient(url, key) : null;