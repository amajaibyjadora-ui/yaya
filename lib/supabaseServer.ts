import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only Supabase client.
 *
 * Uses the service-role key, so it must NEVER be imported into a Client
 * Component or shipped to the browser. It is only used inside the
 * `/api/rsvps` Route Handlers, which run on the server.
 *
 * Returns `null` when the env vars aren't set — the app then falls back to
 * per-device localStorage so the invitation still works before Supabase is
 * wired up. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to enable the
 * shared, live guest list.
 */
let cached: SupabaseClient | null | undefined;

export function getSupabase(): SupabaseClient | null {
  if (cached !== undefined) return cached;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    cached = null;
    return cached;
  }

  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}

export const RSVP_TABLE = "rsvps";
