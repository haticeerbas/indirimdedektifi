import { lastSnapshot, processAlerts, saveScrape, loadSnapshots } from "@/lib/collector";
import { analyzeDiscount } from "@/lib/detector";
import { env, isDemoMode } from "@/lib/env";
import { decideObservation, ObservationSchema, rateLimited } from "@/lib/observe";
import { normalizeProductUrl } from "@/lib/scrapers/url";
import { createAdminClient } from "@/lib/supabase/admin";
import { VERDICT_LABELS } from "@/lib/types";

/**
 * POST /api/observe — tarayıcı eklentisinin, kullanıcının açtığı ürün sayfasında
 * gördüğü fiyatı bildirdiği uç nokta (Amazon, Hepsiburada, n11).
 */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function OPTIONS() {
  return new Response(null, { headers: CORS });
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

export async function POST(req: Request) {
  if (isDemoMode) return json({ error: "Demo modunda topluluk verisi kaydedilmez." }, 400);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  if (rateLimited(ip)) return json({ error: "Çok fazla istek. Biraz sonra tekrar deneyin." }, 429);

  const parsed = ObservationSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Eksik ya da geçersiz fiyat bilgisi." }, 400);

  const db = createAdminClient();
  let n;
  try {
    n = normalizeProductUrl(parsed.data.url);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Geçersiz bağlantı." }, 400);
  }
  const last = await lastSnapshot(db, n.store, n.externalId);
  const decision = decideObservation(parsed.data, last);
  if (decision.action === "reject") return json({ error: decision.reason }, 422);

  let productId: string;
  let saved = false;
  if (decision.action === "save") {
    const res = await saveScrape(db, decision.product, "extension");
    productId = res.productId;
    saved = true;
    await processAlerts(db, productId, decision.product.title, res).catch((e) => console.error("[observe] bildirim", e));
  } else {
    const { data } = await db.from("products").select("id").eq("store", n.store).eq("external_id", n.externalId).single();
    productId = data!.id;
  }

  const a = analyzeDiscount(await loadSnapshots(db, productId));
  return json({
    saved,
    note: decision.action === "skip" ? decision.reason : "Fiyat kaydedildi.",
    known: true,
    verdict: a.verdict,
    label: VERDICT_LABELS[a.verdict],
    claimedPct: a.claimedPct,
    realPct: a.realPct,
    summary: a.summary,
    dataPoints: a.dataPoints,
    detailUrl: `${env.siteUrl}/urun/${productId}`,
  });
}
