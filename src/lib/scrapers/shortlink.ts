import { normalizeProductUrl, UnsupportedUrlError } from "./url";

/** Mobil uygulamaların "Paylaş" menüsünün ürettiği kısa bağlantı alan adları. */
const SHORT_HOSTS = new Set(["ty.gl", "amzn.eu", "amzn.to", "a.co"]);
const MAX_HOPS = 5;
// Masaüstü tarayıcı gibi görünmek önemli: Adjust gibi yönlendirme servisleri telefonu
// uygulamaya ya da uygulama mağazasına, masaüstünü ise web'deki ürün sayfasına gönderir.
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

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

/** Metindeki %2F gibi kodlamaları birkaç kat çözer (iç içe kodlanmış yönlendirme parametreleri için). */
function decodeLayers(text: string): string[] {
  const out = [text];
  let cur = text;
  for (let i = 0; i < 3; i++) {
    try {
      const next = decodeURIComponent(cur);
      if (next === cur) break;
      out.push(next);
      cur = next;
    } catch {
      break;
    }
  }
  return out;
}

/**
 * Bir metinde (yönlendirme adresi, sayfa gövdesi, meta refresh, uygulama bağlantısı) mağaza ürün
 * adresi arar. Adres düz, kaçışlı (https:\/\/) ya da URL kodlu (https%3A%2F%2F) olabilir.
 */
export function findProductUrl(text: string): string | null {
  const re = /https?:\/\/(?:www\.|m\.)?(?:trendyol\.com|amazon\.com\.tr|hepsiburada\.com|n11\.com)[^"'\s<>\\;]*/gi; // ";" intent:// parametrelerinin ayırıcısı
  for (const layer of decodeLayers(text.replace(/\\\//g, "/").replace(/&amp;/g, "&"))) {
    for (const hit of layer.match(re) ?? []) {
      if (isProductUrl(hit)) return hit;
    }
  }
  return null;
}

/** Sunucunun izlemesine izin verilen adres mi? (yalnızca https, iç ağ ve IP adresleri hariç) */
function isSafeToFollow(u: string): boolean {
  try {
    const url = new URL(u);
    if (url.protocol !== "https:") return false;
    const h = url.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return false;
    if (/^[\d.]+$/.test(h) || h.includes(":")) return false; // IP adresleri
    return true;
  } catch {
    return false;
  }
}

/**
 * Kısa bağlantıyı (ör. ty.gl) yönlendirmeleri tek tek izleyerek mağazanın ürün adresine çevirir.
 * Kısa bağlantı değilse girdiyi aynen döndürür. Ara yönlendirme servisleri (ör. Adjust) de
 * izlenir; adresin ya da sayfanın içine gömülü ürün adresi varsa o kullanılır. Yalnızca https
 * izlenir, iç ağ ve IP adreslerine gidilmez, en fazla 5 adım atılır.
 */
export async function resolveShortLink(raw: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  if (!isShortLink(raw)) return raw;
  let current = raw.startsWith("http") ? raw : `https://${raw}`;
  const chain: string[] = [];
  for (let hop = 0; hop < MAX_HOPS; hop++) {
    if (isProductUrl(current)) return current;
    // Ara servis (ör. Adjust) ürün adresini kendi parametrelerinin içinde taşıyabilir
    const embedded = hop > 0 ? findProductUrl(current) : null;
    if (embedded) return embedded;
    if (!isSafeToFollow(current)) break;
    chain.push(new URL(current).hostname);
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
      const found = findProductUrl(await res.text());
      if (found) return found;
    }
    chain.push(`HTTP ${res.status}`);
    break;
  }
  if (isProductUrl(current)) return current;
  console.warn("[shortlink] ürün adresine ulaşılamadı:", chain.join(" → "), "| son:", current.slice(0, 200));
  throw new UnsupportedUrlError(
    "Kısa bağlantı bir ürün sayfasına açılamadı. Uygulamada ürünü açıp \"Paylaş > Bağlantıyı kopyala\" deneyin ya da ürünün trendyol.com adresini yapıştırın.",
  );
}
