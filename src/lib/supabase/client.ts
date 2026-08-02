import { createBrowserClient } from '@supabase/ssr';
import { clientEnv } from '@/lib/env';

export function createSupabaseBrowserClient() {
  return createBrowserClient(clientEnv.SUPABASE_URL, clientEnv.SUPABASE_ANON_KEY);
}
