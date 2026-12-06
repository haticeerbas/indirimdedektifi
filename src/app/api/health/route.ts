import { createClient } from "@supabase/supabase-js";
import { env, isDemoMode } from "@/lib/env";

/**
 * Kurulum kontrolü: hangi ortam değişkenlerinin tanımlı olduğunu yalnızca
 * "var/yok" olarak gösterir. Değerler ASLA döndürülmez.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const db = isDemoMode ? null : await dbCheck();
  return Response.json({
    veritabani: db,
    mod: isDemoMode ? "demo" : "gercek",
    NEXT_PUBLIC_SUPABASE_URL: Boolean(env.supabaseUrl),
    supabaseUrlBicimi: env.supabaseUrl ? /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(env.supabaseUrl) : null,
    supabaseUrlIpucu: env.supabaseUrl ? urlHint(env.supabaseUrl) : null,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: Boolean(env.supabaseAnonKey),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(env.supabaseServiceKey),
    NEXT_PUBLIC_SITE_URL: env.siteUrl,
    GEMINI_API_KEY: Boolean(env.geminiApiKey),
    RESEND_API_KEY: Boolean(env.resendApiKey),
  });
}

/** URL'nin neden geçersiz olduğuna dair, değeri açığa çıkarmayan bir ipucu. */
function urlHint(u: string): string {
  if (/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(u)) return "tamam";
  if (u.includes("supabase.com/dashboard")) return "panel adresi girilmiş; Project URL (https://xxxx.supabase.co) olmalı";
  if (u.startsWith("eyJ") || u.startsWith("sb_")) return "URL yerine anahtar girilmiş";
  if (u.startsWith("postgres")) return "veritabanı bağlantı metni girilmiş; Project URL olmalı";
  if (!u.startsWith("https://")) return "https:// ile başlamıyor";
  return "biçim tanınmadı; Project Settings > Data API > Project URL değerini kopyalayın";
}

/** Her iki anahtarla küçük bir sorgu dener; yalnızca başarı ve hata mesajını döndürür. */
async function dbCheck() {
  const test = async (key: string) => {
    try {
      const c = createClient(env.supabaseUrl, key, { auth: { persistSession: false } });
      const { error, status } = await c.from("products").select("id").limit(1);
      return error ? `hata (HTTP ${status}): ${[error.code, error.message, error.hint].filter(Boolean).join(" · ") || "ayrıntı yok"}` : "tamam";
    } catch (e) {
      return `hata: ${e instanceof Error ? e.message : String(e)}`;
    }
  };
  return {
    anonAnahtar: await test(env.supabaseAnonKey),
    gizliAnahtar: await test(env.supabaseServiceKey),
    anahtarTurleri: `${kind(env.supabaseAnonKey)} + ${kind(env.supabaseServiceKey)}`,
  };
}

const kind = (k: string) => (k.startsWith("sb_publishable_") ? "publishable" : k.startsWith("sb_secret_") ? "secret" : k.startsWith("eyJ") ? "legacy-jwt" : "tanınmayan");
