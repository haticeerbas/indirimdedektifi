/**
 * Mağazaların sayfa başlıklarına eklediği kalıpları ürün adından temizler:
 * "… – Fiyatı", "… Fiyatı, Yorumları", "… Fiyatları ve Özellikleri", "… - Trendyol" vb.
 */
const STORE_SUFFIX = /\s*[-–—|:]\s*(Trendyol|Hepsiburada|n11(\.com)?|Amazon\.com\.tr)\s*$/i;
const PRICE_SUFFIX = /\s*(?:[-–—|:,]\s*)?Fiyat(?:ı|ları)?(?:\s*(?:,|ve|&)\s*(?:Yorumları|Özellikleri|Yorumlar))*\s*$/i;
const AMAZON_PREFIX = /^Amazon\.com\.tr\s*:\s*/i;

export function cleanProductTitle(raw: string | null | undefined): string {
  let t = (raw ?? "").replace(/\s+/g, " ").trim().replace(AMAZON_PREFIX, "");
  // Ekler art arda gelebilir ("… - Fiyatı, Yorumları - Trendyol"): değişmeyene kadar sök
  for (let i = 0; i < 4; i++) {
    const next = t.replace(STORE_SUFFIX, "").replace(PRICE_SUFFIX, "").trim();
    if (next === t) break;
    t = next;
  }
  return t.replace(/[\s\-–—|:,]+$/, "").trim() || "Adsız ürün";
}
