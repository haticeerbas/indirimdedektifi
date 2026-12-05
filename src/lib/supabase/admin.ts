import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../env";

let admin: SupabaseClient | null = null;

/**
 * Service role anahtarıyla çalışan istemci: RLS'yi atlar.
 * YALNIZCA sunucuda (API route, worker) kullanılır; tarayıcıya asla gönderilmez.
 */
export function createAdminClient(): SupabaseClient {
  if (!admin) {
    if (!env.supabaseUrl || !env.supabaseServiceKey) {
      throw new Error("Supabase bilgileri eksik: NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY gerekli.");
    }
    admin = createClient(env.supabaseUrl, env.supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return admin;
}
