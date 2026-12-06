import type { ScrapedProduct } from "../types";
import { parseAmazon } from "./amazon";
import { BlockedError, ParseError } from "./errors";
import { parseTrendyol } from "./trendyol";
import { normalizeProductUrl } from "./url";

export { normalizeProductUrl, UnsupportedUrlError } from "./url";
export { BlockedError, ParseError } from "./errors";

const USER_AGENT =
  process.env.SCRAPER_USER_AGENT ??
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** Sayfanın HTML'ini indirir. Bot koruması sezilirse BlockedError fırlatır. */
export async function fetchHtml(url: string, timeoutMs = 15000): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.6",
        "Cache-Control": "no-cache",
      },
    });
    if (res.status === 403 || res.status === 429 || res.status === 503) {
      throw new BlockedError(`Site isteği reddetti (HTTP ${res.status}).`);
    }
    if (!res.ok) throw new Error(`Sayfa indirilemedi (HTTP ${res.status}).`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/** Bağlantıyı tanır, sayfayı indirir ve doğru çözümleyiciyle ürün bilgisini çıkarır. */
export async function scrapeProduct(rawUrl: string): Promise<ScrapedProduct> {
  const n = normalizeProductUrl(rawUrl);
  const html = await fetchHtml(n.canonicalUrl);
  try {
    return parseHtml(n.store, html, n.canonicalUrl, n.externalId);
  } catch (err) {
    // Hata ayıklamayı kolaylaştırmak için hangi sayfanın geldiğini mesaja ekle
    if (err instanceof ParseError) throw new ParseError(`${err.message} (gelen sayfa: ${describePage(html)})`);
    throw err;
  }
}

/** İndirilen sayfanın kısa tarifi: başlık ve uzunluk (kişisel veri içermez). */
export function describePage(html: string): string {
  const title = html.match(/<title[^>]*>([^<]{0,120})/i)?.[1]?.trim() ?? "başlık yok";
  return `"${title}", ${html.length} karakter`;
}

export function parseHtml(store: ScrapedProduct["store"], html: string, canonicalUrl: string, externalId: string) {
  return store === "trendyol" ? parseTrendyol(html, canonicalUrl, externalId) : parseAmazon(html, canonicalUrl, externalId);
}
