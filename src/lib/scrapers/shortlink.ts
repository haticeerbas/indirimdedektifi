import { normalizeProductUrl, UnsupportedUrlError } from "./url";

/** Mobil uygulamaların "Paylaş" menüsünün ürettiği kısa bağlantı alan adları. */
const SHORT_HOSTS = new Set(["ty.gl", "amzn.eu", "amzn.to", "a.co"]);
const MAX_HOPS = 5;
const USER_AGENT =
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.toLowerCase().replace(/^www\.|^m\./, "");
  } catch {
    return "";
  }
};

/**
 * Yapıştırılan metnin içinden ilk bağlantıyı çıkarır. Telefon uygulamaları bağlantıyı
 * çoğu zaman "Bu ürünü Trendyol'da gördüm: https://ty.gl/..." gibi bir metinle paylaşır.
 */
export function extractUrl(text: string): string {
  const t = text.trim();
  const m = t.match(/https?:\/\/[^\s"'<>]+/i) ?? t.match(/\b(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+\/[^\s"'<>]*/i);
  return (m ? m[0] : t).replace(/[),.;!?]+$/, "");
}

export const isShortLink = (raw: string) => SHORT_HOSTS.has(hostOf(raw));

const isProductUrl = (u: string) => {
  try {
    normalizeProductUrl(u);
    return true;
  } catch {
    return false;
  }
};

/** Sayfa gövdesinde (yönlendirme sayfası, meta refresh, uygulama bağlantısı) bir mağaza ürün adresi arar. */
function findProductUrlInHtml(html: string): string | null {
  const re = /https?:(?:\/|\\\/){2}(?:www\.|m\.)?(?:trendyol\.com|amazon\.com\.tr|hepsiburada\.com|n11\.com)[^"'\s<>\\]*/gi;
  for (const hit of html.match(re) ?? []) {
    const u = hit.replace(/\\\//g, "/").replace(/&amp;/g, "&");
    if (isProductUrl(u)) return u;
  }
  return null;
}

/**
 * Kısa bağlantıyı (ör. ty.gl) yönlendirmeleri tek tek izleyerek mağazanın ürün adresine çevirir.
 * Kısa bağlantı değilse girdiyi aynen döndürür. Yalnızca bilinen kısa alan adları ve mağaza
 * alan adları izlenir; başka bir siteye yönlendirme durdurulur.
 */
export async function resolveShortLink(raw: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  if (!isShortLink(raw)) return raw;
  let current = raw.startsWith("http") ? raw : `https://${raw}`;
  for (let hop = 0; hop < MAX_HOPS; hop++) {
    if (isProductUrl(current)) return current;
    if (!isShortLink(current)) break;
    let res: Response;
    try {
      res = await fetchImpl(current, {
        redirect: "manual",
        headers: { "User-Agent": USER_AGENT, Accept: "text/html,*/*;q=0.8", "Accept-Language": "tr-TR,tr;q=0.9" },
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      break;
    }
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      current = new URL(location, current).toString();
      continue;
    }
    if (res.ok) {
      const found = findProductUrlInHtml(await res.text());
      if (found) return found;
    }
    break;
  }
  if (isProductUrl(current)) return current;
  throw new UnsupportedUrlError(
    "Kısa bağlantı bir ürün sayfasına açılamadı. Uygulamada ürünü açıp \"Paylaş > Bağlantıyı kopyala\" deneyin ya da ürünün trendyol.com adresini yapıştırın.",
  );
}
