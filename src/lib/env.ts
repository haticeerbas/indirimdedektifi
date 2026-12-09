// Ortam değişkenleri tek yerden okunur. Açıklamalar için .env.example dosyasına bakın.

/** Kopyala-yapıştır hatalarını tolere eder: boşluk, tırnak, sondaki / ve /rest/v1 eki. */
function cleanSupabaseUrl(raw: string | undefined): string {
  return (raw ?? "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\/rest\/v1\/?$/i, "")
    .replace(/\/+$/, "");
}
const clean = (raw: string | undefined) => (raw ?? "").trim().replace(/^["']|["']$/g, "");

export const env = {
  supabaseUrl: cleanSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: clean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  supabaseServiceKey: clean(process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY),
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  alertFrom: process.env.ALERT_FROM_EMAIL ?? "İndirim Dedektifi <onboarding@resend.dev>",
  /** Brevo: alan adı olmadan, doğrulanmış tek bir gönderici adresiyle herkese e-posta gönderebilir. */
  brevoApiKey: (process.env.BREVO_API_KEY ?? "").trim(),
  brevoSenderEmail: (process.env.BREVO_SENDER_EMAIL ?? "").trim(),
  cronSecret: process.env.CRON_SECRET ?? "",
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
};

/**
 * Supabase bilgileri girilmemişse site "demo modunda" çalışır: örnek veriler
 * bellekte üretilir, giriş gerekmez. Böylece proje kurulum yapılmadan da incelenebilir.
 */
export const isDemoMode = !env.supabaseUrl || !env.supabaseAnonKey || !env.supabaseServiceKey;
