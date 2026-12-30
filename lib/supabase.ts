/**
 * supabase.ts — The Supabase client (Phase 3: login + cloud sync).
 *
 * Only the public URL and the anon (publishable) key are used here.
 * The anon key is safe in the browser because Row Level Security in
 * the database decides what each logged-in user can see — see
 * supabase/schema.sql. The service-role key must NEVER be used in
 * this app; it bypasses those rules.
 *
 * If the env vars are missing, isSupabaseConfigured is false and the
 * whole app keeps running in local mode, exactly like Phase 1/2.
 */

import { createClient, SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(url && anonKey);

let client: SupabaseClient | null = null;

/** The shared browser client, or null when cloud sync is not set up. */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!client) {
    client = createClient(url!, anonKey!, {
      auth: {
        flowType: "pkce",
        persistSession: true,
        autoRefreshToken: true,
        // The auth callback page exchanges the login code itself.
        // Letting the client also auto-exchange it caused a double
        // exchange: the second attempt failed with a PKCE error
        // even though the user was already logged in.
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}
