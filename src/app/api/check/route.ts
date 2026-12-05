import { analyzeDiscount } from "@/lib/detector";
import { env } from "@/lib/env";
import { repo } from "@/lib/repo";
import { normalizeProductUrl } from "@/lib/scrapers";
import { VERDICT_LABELS } from "@/lib/types";

/**
 * Tarayıcı eklentisinin kullandığı herkese açık uç nokta.
 * GET /api/check?url=<ürün bağlantısı>  ->  bilinen ürünse karar ve gerçek indirim oranı
 */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "public, max-age=300",
};

export function OPTIONS() {
  return new Response(null, { headers: CORS });
}

export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("url") ?? "";
  let n;
  try {
    n = normalizeProductUrl(url);
  } catch {
    return Response.json({ known: false, supported: false }, { headers: CORS });
  }
  const product = await repo.findByExternal(n.store, n.externalId);
  if (!product) {
    return Response.json(
      { known: false, supported: true, trackUrl: `${env.siteUrl}/panel?ekle=${encodeURIComponent(n.canonicalUrl)}` },
      { headers: CORS },
    );
  }
  const detail = await repo.getProduct(product.id);
  const a = analyzeDiscount(detail!.snapshots);
  return Response.json(
    {
      known: true,
      supported: true,
      verdict: a.verdict,
      label: VERDICT_LABELS[a.verdict],
      claimedPct: a.claimedPct,
      realPct: a.realPct,
      referencePrice: a.referencePrice,
      summary: a.summary,
      detailUrl: `${env.siteUrl}/urun/${product.id}`,
    },
    { headers: CORS },
  );
}
