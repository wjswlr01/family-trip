import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { clientEnv, serverEnv } from '@/lib/env';

let cached: SupabaseClient | null = null;

export function createSupabaseAdminClient(): SupabaseClient {
  if (cached) return cached;
  cached = createClient(clientEnv.SUPABASE_URL, serverEnv.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return cached;
}
