import { createClient } from "@supabase/supabase-js";

/**
 * Browser Supabase client using the PUBLIC anon (publishable) key. It can only read
 * verified buyers' active offers (enforced by Row-Level Security) and call Edge Functions.
 * When the env vars are missing the app runs in demo mode with example buyers.
 *
 * Never put the service role / secret key in a NEXT_PUBLIC_ variable.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase =
  url && publicKey ? createClient(url, publicKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;

export const isLive = supabase !== null;
