import { complaintDraft } from "@/lib/ai";
import { cached } from "@/lib/ai-cache";
import { analyzeDiscount } from "@/lib/detector";
import { repo } from "@/lib/repo";

/** Yanıltıcı indirim için şikâyet dilekçesi taslağı üretir. */
export async function POST(_req: Request, ctx: RouteContext<"/api/products/[id]/complaint">) {
  const { id } = await ctx.params;
  const detail = await repo.getProduct(id);
  if (!detail) return Response.json({ error: "Ürün bulunamadı." }, { status: 404 });
  const a = analyzeDiscount(detail.snapshots);
  if (a.verdict !== "fake" && a.verdict !== "inflated") {
    return Response.json({ error: "Bu ürün için yanıltıcı indirim tespit edilmedi." }, { status: 400 });
  }
  const key = `v2:${a.verdict}:${a.price}:${a.listPrice}:${a.referencePrice}`;
  const out = await cached(id, "complaint", key, () => complaintDraft(detail.product, a));
  return Response.json(out);
}
