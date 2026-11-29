import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * The Castler database (Supabase) — accounts, orders and the plans' documents.
 * Server only, with the service role (every table has RLS on and no policies).
 * Null when SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY aren't set: the rest of
 * the site keeps working, the cabinet says it's unavailable.
 */
let client: SupabaseClient | null | undefined;

export function db(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  client = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return client;
}
