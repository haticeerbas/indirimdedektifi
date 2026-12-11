import { z } from "zod";
import { currentUser, repo } from "@/lib/repo";
import {
  BlockedError,
  ExtensionOnlyError,
  extractUrl,
  normalizeProductUrl,
  ParseError,
  resolveShortLink,
  scrapeProduct,
  UnsupportedUrlError,
} from "@/lib/scrapers";

const Body = z.object({ url: z.string().min(8).max(2000) });

/** Bağlantıyı takibe alır: sayfayı okur, ürünü kaydeder, kullanıcıya takip oluşturur. */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Takibe almak için giriş yapın." }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bir ürün bağlantısı yapıştırın." }, { status: 400 });

  try {
    // Telefon uygulamasından gelen metni ve kısa bağlantıları (ör. ty.gl) ürün adresine çevir
    const n = normalizeProductUrl(await resolveShortLink(extractUrl(parsed.data.url)));
    // Ürün sistemde zaten varsa siteyi tekrar yormadan takibe ekle
    const existing = await repo.findByExternal(n.store, n.externalId);
    if (existing) {
      await repo.trackProduct(user.id, {
        store: existing.store,
        externalId: existing.externalId,
        canonicalUrl: existing.url,
        title: existing.title,
        brand: existing.brand,
        imageUrl: existing.imageUrl,
        category: existing.category,
        price: existing.currentPrice,
        listPrice: existing.listPrice,
        currency: existing.currency,
        inStock: existing.inStock,
      });
      return Response.json({ productId: existing.id, existed: true });
    }
    const scraped = await scrapeProduct(n.canonicalUrl);
    const { productId } = await repo.trackProduct(user.id, scraped);
    return Response.json({ productId, existed: false });
  } catch (err) {
    if (err instanceof UnsupportedUrlError) return Response.json({ error: err.message }, { status: 400 });
    if (err instanceof ExtensionOnlyError) return Response.json({ error: err.message, extension: true }, { status: 409 });
    if (err instanceof BlockedError) {
      const amazon = /amazon\.com\.tr|amzn\.(?:eu|to)\/|\/\/a\.co\//i.test(parsed.data.url);
      return Response.json(
        {
          error: amazon
            ? "Amazon, sunucumuzdan gelen otomatik istekleri şu an kabul etmiyor. Bu bilinen bir kısıt; şimdilik Trendyol ürünlerini takip edebilirsiniz."
            : "Mağaza şu an isteğimizi engelledi. Birkaç dakika sonra tekrar deneyin.",
        },
        { status: 503 },
      );
    }
    if (err instanceof ParseError)
      return Response.json({ error: `${err.message} Mağaza sayfa yapısını değiştirmiş olabilir.` }, { status: 422 });
    console.error("[track]", err);
    return Response.json({ error: "Ürün sayfası okunamadı. Bağlantıyı kontrol edip tekrar deneyin." }, { status: 502 });
  }
}
