import type { Store } from "../types";

export class UnsupportedUrlError extends Error {
  constructor(msg = "Bu bağlantı desteklenmiyor. Şimdilik Trendyol ve Amazon.com.tr ürün sayfaları destekleniyor.") {
    super(msg);
    this.name = "UnsupportedUrlError";
  }
}

export interface NormalizedUrl {
  store: Store;
  externalId: string;
  canonicalUrl: string;
}

/**
 * Kullanıcının yapıştırdığı bağlantıyı tanır, takip parametrelerini atar ve
 * aynı ürün için her zaman aynı adresi üretir (tekrarlı kayıtları önler).
 */
export function normalizeProductUrl(raw: string): NormalizedUrl {
  let url: URL;
  try {
    url = new URL(raw.trim().startsWith("http") ? raw.trim() : `https://${raw.trim()}`);
  } catch {
    throw new UnsupportedUrlError("Geçerli bir bağlantı değil.");
  }
  const host = url.hostname.toLowerCase().replace(/^www\.|^m\./, "");

  if (host === "trendyol.com") {
    // Örnek: /apple/iphone-15-128-gb-p-765727212?boutiqueId=61&merchantId=968
    const m = url.pathname.match(/-p-(\d+)\/?$/);
    if (!m) throw new UnsupportedUrlError("Bu bir Trendyol ürün sayfası gibi görünmüyor (adreste -p-<numara> yok).");
    const path = url.pathname.replace(/\/$/, "");
    return { store: "trendyol", externalId: m[1], canonicalUrl: `https://www.trendyol.com${path}` };
  }

  if (host === "amazon.com.tr") {
    // Örnek: /Apple-iPhone/dp/B0CHX1W1XY/ref=sr_1_1?... ya da /gp/product/B0CHX1W1XY
    const m = url.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:[/?]|$)/i);
    if (!m) throw new UnsupportedUrlError("Bu bir Amazon ürün sayfası gibi görünmüyor (adreste /dp/<ASIN> yok).");
    const asin = m[1].toUpperCase();
    return { store: "amazon", externalId: asin, canonicalUrl: `https://www.amazon.com.tr/dp/${asin}` };
  }

  throw new UnsupportedUrlError();
}
