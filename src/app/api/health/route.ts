import { env, isDemoMode } from "@/lib/env";

/**
 * Kurulum kontrolü: hangi ortam değişkenlerinin tanımlı olduğunu yalnızca
 * "var/yok" olarak gösterir. Değerler ASLA döndürülmez.
 */
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({
    mod: isDemoMode ? "demo" : "gercek",
    NEXT_PUBLIC_SUPABASE_URL: Boolean(env.supabaseUrl),
    supabaseUrlBicimi: env.supabaseUrl ? /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(env.supabaseUrl) : null,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: Boolean(env.supabaseAnonKey),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(env.supabaseServiceKey),
    NEXT_PUBLIC_SITE_URL: env.siteUrl,
    GEMINI_API_KEY: Boolean(env.geminiApiKey),
    RESEND_API_KEY: Boolean(env.resendApiKey),
  });
}
