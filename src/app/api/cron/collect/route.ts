import { runCollection, runStaleCheck } from "@/lib/collector";
import { env, isDemoMode } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GitHub Actions'a alternatif tetikleyici (ör. Vercel Cron veya cron-job.org).
 * Yetki: "Authorization: Bearer <CRON_SECRET>" başlığı ya da (Authorization başlığını iletmeyen
 * servisler için, ör. cron-job.org) "X-Cron-Secret: <CRON_SECRET>" başlığı ya da, başlık gönderemeyen
 * servisler için son çare olarak, adreste "?anahtar=<CRON_SECRET>" zorunludur.
 * Sunucusuz fonksiyon süre sınırı nedeniyle tek seferde az sayıda ürün işler.
 */
export const maxDuration = 60;

export async function GET(req: Request) {
  if (isDemoMode) return Response.json({ error: "Demo modunda toplayıcı çalışmaz." }, { status: 400 });
  // Değerlerin başındaki/sonundaki boşluk ve satır sonları yok sayılır (kopyala-yapıştır hatalarına karşı).
  const secret = env.cronSecret.trim();
  const header = (req.headers.get("authorization") ?? "").trim();
  const altHeader = (req.headers.get("x-cron-secret") ?? new URL(req.url).searchParams.get("anahtar") ?? "").trim();
  if (!secret) {
    return Response.json({ error: "Yetkisiz.", sebep: "Sunucuda CRON_SECRET tanımlı değil." }, { status: 401 });
  }
  if (altHeader) {
    if (altHeader !== secret) {
      return Response.json({ error: "Yetkisiz.", sebep: "X-Cron-Secret / anahtar değeri CRON_SECRET ile eşleşmiyor." }, { status: 401 });
    }
  } else if (!header) {
    return Response.json(
      { error: "Yetkisiz.", sebep: "Authorization ya da X-Cron-Secret başlığı ya da anahtar parametresi gelmedi." },
      { status: 401 },
    );
  } else {
    const match = /^bearer\s+(.+)$/i.exec(header);
    if (!match) {
      return Response.json(
        { error: "Yetkisiz.", sebep: "Authorization başlığı 'Bearer <değer>' biçiminde değil." },
        { status: 401 },
      );
    }
    if (match[1].trim() !== secret) {
      return Response.json({ error: "Yetkisiz.", sebep: "Değer CRON_SECRET ile eşleşmiyor." }, { status: 401 });
    }
  }
  const db = createAdminClient();
  const summary = await runCollection(db, { limit: 8, delayMs: [1500, 3000] });
  // Eklentiyle toplanan ürünlerde uzun süre fiyat gelmemesi: kaldırılmış ya da tükenmiş olabilir
  const staleAlerts = await runStaleCheck(db).catch((e) => {
    console.error("[collect] eski veri kontrolü", e);
    return 0;
  });
  return Response.json({ ...summary, alerts: summary.alerts + staleAlerts, staleAlerts });
}
