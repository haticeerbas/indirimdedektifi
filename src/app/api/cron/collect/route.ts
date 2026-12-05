import { runCollection } from "@/lib/collector";
import { env, isDemoMode } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GitHub Actions'a alternatif tetikleyici (ör. Vercel Cron veya cron-job.org).
 * Yetki: "Authorization: Bearer <CRON_SECRET>" başlığı zorunludur.
 * Sunucusuz fonksiyon süre sınırı nedeniyle tek seferde az sayıda ürün işler.
 */
export const maxDuration = 60;

export async function GET(req: Request) {
  if (isDemoMode) return Response.json({ error: "Demo modunda toplayıcı çalışmaz." }, { status: 400 });
  if (!env.cronSecret || req.headers.get("authorization") !== `Bearer ${env.cronSecret}`) {
    return Response.json({ error: "Yetkisiz." }, { status: 401 });
  }
  const summary = await runCollection(createAdminClient(), { limit: 8, delayMs: [1500, 3000] });
  return Response.json(summary);
}
