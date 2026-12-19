import { complaintDraft, complaintTemplate } from "@/lib/ai";
import { cachedOrTemplate } from "@/lib/ai-cache";
import { analyzeDiscount } from "@/lib/detector";
import { repo } from "@/lib/repo";

// Arka planda süren yapay zekâ üretimi için (bkz. cachedOrTemplate).
export const maxDuration = 120;

/** Yanıltıcı indirim için şikâyet dilekçesi taslağı üretir. */
export async function POST(_req: Request, ctx: RouteContext<"/api/products/[id]/complaint">) {
  const { id } = await ctx.params;
  const detail = await repo.getProduct(id);
  if (!detail) return Response.json({ error: "Ürün bulunamadı." }, { status: 404 });
  const a = analyzeDiscount(detail.snapshots);
  if (a.verdict !== "fake" && a.verdict !== "inflated") {
    return Response.json({ error: "Bu ürün için yanıltıcı indirim tespit edilmedi." }, { status: 400 });
  }
  const key = `v5:${a.verdict}:${a.price}:${a.listPrice}:${a.referencePrice}:${a.discountStartedAt?.slice(0, 10) ?? ""}`;
  const out = await cachedOrTemplate(id, "complaint", key, () => complaintDraft(detail.product, a), () => complaintTemplate(detail.product, a), 20000);
  return Response.json(out);
}
