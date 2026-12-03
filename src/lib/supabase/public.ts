import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getSupabaseConfig } from "./config";

let cachedPublicClient: ReturnType<typeof createClient<Database>> | null = null;

/**
 * Cookie-less anonymous Supabase client for public SSR / ISR routes and proxy lookups.
 * Why: reading `cookies()` forces Next.js into `force-dynamic` (`cache-control: private, no-store`),
 * blocking edge CDN caching. Using a cookie-less anon client preserves strict RLS (`anon` policies)
 * while enabling ISR (`revalidate`) on public profile pages.
 * @see docs/architecture.md
 */
export function createPublicClient() {
  if (!cachedPublicClient) {
    const { url, key } = getSupabaseConfig();
    cachedPublicClient = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedPublicClient;
}
