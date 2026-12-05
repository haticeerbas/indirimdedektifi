/**
 * ZAMANLANMIŞ FİYAT TOPLAYICI
 *
 * Çalıştırma:   npm run collect
 * Otomatik:     .github/workflows/collect.yml her 3 saatte bir çalıştırır.
 *
 * Gerekli ortam değişkenleri: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 * İsteğe bağlı: RESEND_API_KEY (e-posta), GEMINI_API_KEY (ürün eşleştirme), COLLECT_LIMIT
 */
import "dotenv/config";
import { config } from "dotenv";
config({ path: ".env.local" });

async function main() {
  // Ortam değişkenleri yüklendikten sonra içe aktar
  const { createAdminClient } = await import("../src/lib/supabase/admin");
  const { runCollection } = await import("../src/lib/collector");

  const limit = Number(process.env.COLLECT_LIMIT ?? 60);
  const started = Date.now();
  console.log(`[collect] başladı — en fazla ${limit} ürün`);
  const summary = await runCollection(createAdminClient(), { limit });
  console.log(`[collect] bitti (${Math.round((Date.now() - started) / 1000)} sn)`, {
    kontrol: summary.checked,
    guncellendi: summary.updated,
    hata: summary.failed,
    engellendi: summary.blocked,
    bildirim: summary.alerts,
  });
  for (const e of summary.errors) console.log("  -", e);
  // Hepsi başarısız olduysa iş "başarısız" görünsün ki GitHub e-posta ile haber versin
  if (summary.checked > 0 && summary.updated === 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
