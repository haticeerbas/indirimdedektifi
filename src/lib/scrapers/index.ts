import { SERVER_STORES, STORE_LABELS, type ScrapedProduct } from "../types";
import { parseAmazon } from "./amazon";
import { BlockedError, ExtensionOnlyError, NotFoundError, ParseError } from "./errors";
import { parseTrendyol } from "./trendyol";
import { normalizeProductUrl } from "./url";

export { normalizeProductUrl, UnsupportedUrlError } from "./url";
export { extractUrl, isShortLink, resolveShortLink } from "./shortlink";
export { BlockedError, ExtensionOnlyError, NotFoundError, ParseError } from "./errors";

const USER_AGENT =
  process.env.SCRAPER_USER_AGENT ??
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** Sayfanın HTML'ini indirir. Bot koruması sezilirse BlockedError fırlatır. */
/**
 * Mağazaya "Türkiye mağazası, Türkçe" olduğumuzu bildiren bölge çerezleri.
 * Kişisel veri değildir; bunlar olmadan Trendyol yurt dışındaki sunuculara
 * (Vercel, GitHub Actions) uluslararası mağazayı ya da 404 döndürür.
 */
const REGION_COOKIES: Record<string, string> = {
  "trendyol.com": "platform=web; storefrontId=1; countryCode=TR; language=tr",
  "amazon.com.tr": "i18n-prefs=TRY; lc-acbtr=tr_TR",
};

function regionCookie(url: string): string | undefined {
  const host = new URL(url).hostname.replace(/^www\./, "");
  return REGION_COOKIES[host];
}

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
        ...(regionCookie(url) ? { Cookie: regionCookie(url)! } : {}),
      },
    });
    if (res.status === 403 || res.status === 429 || res.status === 503) {
      throw new BlockedError(`Site isteği reddetti (HTTP ${res.status}).`);
    }
    if (res.status === 404 || res.status === 410) {
      throw new NotFoundError(`Ürün sayfası bulunamadı (HTTP ${res.status}); ürün mağazadan kaldırılmış olabilir.`);
    }
    if (!res.ok) throw new Error(`Sayfa indirilemedi (HTTP ${res.status}${res.url !== url ? `, yönlendirildi: ${new URL(res.url).pathname.slice(0, 60)}` : ""}).`);
    if (res.url && res.url !== url && isRedirectAwayFromProduct(url, res.url)) {
      throw new NotFoundError("Ürün sayfası başka bir sayfaya yönlendirildi; ürün mağazadan kaldırılmış olabilir.");
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/** Aynı sitede ürün sayfasından ürün olmayan bir sayfaya (arama, kategori, ana sayfa) yönlendirildi mi? */
function isRedirectAwayFromProduct(from: string, to: string): boolean {
  try {
    if (new URL(from).hostname !== new URL(to).hostname) return false; // bölge/alan adı yönlendirmesi: kaldırılma sayılmaz
    normalizeProductUrl(to);
    return false; // hâlâ bir ürün sayfası
  } catch {
    return true;
  }
}

/** Bağlantıyı tanır, sayfayı indirir ve doğru çözümleyiciyle ürün bilgisini çıkarır. */
export async function scrapeProduct(rawUrl: string): Promise<ScrapedProduct> {
  const n = normalizeProductUrl(rawUrl);
  if (!SERVER_STORES.includes(n.store)) throw new ExtensionOnlyError(STORE_LABELS[n.store]);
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
  if (store === "trendyol") return parseTrendyol(html, canonicalUrl, externalId);
  if (store === "amazon") return parseAmazon(html, canonicalUrl, externalId);
  throw new ExtensionOnlyError(STORE_LABELS[store]);
}
