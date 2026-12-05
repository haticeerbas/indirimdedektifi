// Ortam değişkenleri tek yerden okunur. Açıklamalar için .env.example dosyasına bakın.

export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  supabaseServiceKey: process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  alertFrom: process.env.ALERT_FROM_EMAIL ?? "İndirim Dedektifi <onboarding@resend.dev>",
  cronSecret: process.env.CRON_SECRET ?? "",
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
};

/**
 * Supabase bilgileri girilmemişse site "demo modunda" çalışır: örnek veriler
 * bellekte üretilir, giriş gerekmez. Böylece proje kurulum yapılmadan da incelenebilir.
 */
export const isDemoMode = !env.supabaseUrl || !env.supabaseAnonKey || !env.supabaseServiceKey;
