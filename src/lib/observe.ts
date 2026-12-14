import { z } from "zod";
import { round2 } from "./price";
import { normalizeProductUrl } from "./scrapers/url";
import { EXTENSION_STORES, type PriceSnapshot, type ScrapedProduct } from "./types";

/**
 * TOPLULUK FİYAT KATKISI
 *
 * Amazon, Hepsiburada ve n11 sunucumuzdan gelen istekleri engelliyor. Bu mağazalarda
 * fiyatı, kullanıcı ürün sayfasını kendi tarayıcısında açtığında eklenti okur ve buraya
 * gönderir. Kimse bot gibi davranmaz: veri, kullanıcının kendi ziyaretinden gelir.
 *
 * Gelen veri doğrulanmadan kaydedilmez. Bu modül saf fonksiyonlardan oluşur ve test edilir.
 */

export const ObservationSchema = z.object({
  url: z.string().min(10).max(2000),
  title: z.string().trim().min(2).max(300),
  brand: z.string().trim().max(120).nullish(),
  image: z.string().max(1000).nullish(),
  category: z.string().trim().max(120).nullish(),
  /** Stokta olmayan üründe mağaza fiyatı göstermeyebilir: o zaman yalnızca stok bilgisi gelir. */
  price: z.number().positive().max(10_000_000).nullish(),
  listPrice: z.number().positive().max(100_000_000).nullish(),
  inStock: z.boolean().default(true),
}).refine((o) => o.price != null || o.inStock === false, { message: "Fiyat eksik.", path: ["price"] });
export type Observation = z.infer<typeof ObservationSchema>;

/** Aynı ürün için aynı fiyat bu süreden sık kaydedilmez. */
export const DEDUPE_MINUTES = 30;
/** Son kayıttan bu oranda (yukarı ya da aşağı) sapan fiyat şüpheli sayılır ve reddedilir. */
export const MAX_JUMP = 0.8;

export type ObservationDecision =
  | { action: "save"; product: ScrapedProduct }
  | { action: "skip"; reason: string; product: ScrapedProduct }
  | { action: "reject"; reason: string };

export function decideObservation(obs: Observation, last: PriceSnapshot | null, now = Date.now()): ObservationDecision {
  let n;
  try {
    n = normalizeProductUrl(obs.url);
  } catch (e) {
    return { action: "reject", reason: e instanceof Error ? e.message : "Geçersiz bağlantı." };
  }
  if (!EXTENSION_STORES.includes(n.store)) {
    return { action: "reject", reason: "Bu mağazanın fiyatları sunucu tarafından toplanıyor." };
  }

  // Fiyatı görünmeyen "stokta yok" bildirimi: son bilinen fiyatla yalnızca stok durumu kaydedilir
  const stockOnly = obs.price == null;
  if (stockOnly && !last) {
    return { action: "reject", reason: "Ürün stokta yok ve fiyatı görünmüyor; ilk kayıt için fiyat gerekiyor." };
  }
  const price = stockOnly ? last!.price : round2(obs.price!);
  // Üstü çizili fiyat yalnızca satış fiyatından büyük ve makul aralıktaysa kabul edilir
  const listPrice = stockOnly
    ? (last!.listPrice ?? null)
    : obs.listPrice && obs.listPrice > price && obs.listPrice <= price * 10
      ? round2(obs.listPrice)
      : null;
  // Görsel adresi yalnızca https ise saklanır (sayfaya keyfi içerik gömülmesin)
  const imageUrl = obs.image && /^https:\/\/[^\s"'<>]+$/.test(obs.image) ? obs.image : null;

  const product: ScrapedProduct = {
    store: n.store,
    externalId: n.externalId,
    canonicalUrl: n.canonicalUrl,
    title: cleanTitle(obs.title),
    brand: obs.brand || null,
    imageUrl,
    category: obs.category || null,
    price,
    listPrice,
    currency: "TRY",
    inStock: obs.inStock,
  };

  if (last && !stockOnly) {
    const jump = Math.abs(price - last.price) / last.price;
    if (jump > MAX_JUMP) {
      return { action: "reject", reason: `Fiyat son kayda göre %${Math.round(jump * 100)} farklı; doğrulanamadığı için kaydedilmedi.` };
    }
    const sameValues = last.price === price && (last.listPrice ?? null) === listPrice && last.inStock === obs.inStock;
    const recent = now - Date.parse(last.capturedAt) < DEDUPE_MINUTES * 60_000;
    if (sameValues && recent) return { action: "skip", reason: "Bu fiyat kısa süre önce kaydedildi.", product };
  }
  if (stockOnly && last!.inStock === false && now - Date.parse(last!.capturedAt) < DEDUPE_MINUTES * 60_000) {
    return { action: "skip", reason: "Stok durumu kısa süre önce kaydedildi.", product };
  }
  return { action: "save", product };
}

function cleanTitle(t: string): string {
  return t
    .replace(/\s+Fiyatları ve Özellikleri\s*$/i, "")
    .replace(/\s*[-|:]\s*(Hepsiburada|n11|Amazon\.com\.tr)\s*$/i, "")
    .replace(/^Amazon\.com\.tr\s*:\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Basit, bellekte tutulan istek sınırlayıcı (sunucu örneği başına).
 * IP adresi saklanmaz; yalnızca kısa süreli bir sayaç tutulur.
 */
const hits = new Map<string, number[]>();
export function rateLimited(key: string, limit = 40, windowMs = 10 * 60_000, now = Date.now()): boolean {
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > limit;
}
