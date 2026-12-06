import { createClient } from "@supabase/supabase-js";
import { env, isDemoMode } from "@/lib/env";
import { describePage, fetchHtml, normalizeProductUrl, parseHtml } from "@/lib/scrapers";

/**
 * Kurulum kontrolü: hangi ortam değişkenlerinin tanımlı olduğunu yalnızca
 * "var/yok" olarak gösterir. Değerler ASLA döndürülmez.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  // ?test=<ürün bağlantısı>: sunucunun o sayfayı nasıl gördüğünü gösterir.
  // Yalnızca Trendyol/Amazon ürün adresleri kabul edilir (keyfi adres indirilmez).
  const testUrl = new URL(req.url).searchParams.get("test");
  if (testUrl) return Response.json(await scrapeTest(testUrl));
  // ?probe=1: yeni mağaza adaylarının sunucumuza sayfa verip vermediğini sabit örnek adreslerle dener.
  if (new URL(req.url).searchParams.get("probe")) return Response.json(await probeStores());
  const db = isDemoMode ? null : await dbCheck();
  return Response.json({
    bolge: process.env.VERCEL_REGION ?? "yerel",
    veritabani: db,
    mod: isDemoMode ? "demo" : "gercek",
    NEXT_PUBLIC_SUPABASE_URL: Boolean(env.supabaseUrl),
    supabaseUrlBicimi: env.supabaseUrl ? /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(env.supabaseUrl) : null,
    supabaseUrlIpucu: env.supabaseUrl ? urlHint(env.supabaseUrl) : null,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: Boolean(env.supabaseAnonKey),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(env.supabaseServiceKey),
    NEXT_PUBLIC_SITE_URL: env.siteUrl,
    GEMINI_API_KEY: Boolean(env.geminiApiKey),
    RESEND_API_KEY: Boolean(env.resendApiKey),
  });
}

/** URL'nin neden geçersiz olduğuna dair, değeri açığa çıkarmayan bir ipucu. */
function urlHint(u: string): string {
  if (/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(u)) return "tamam";
  if (u.includes("supabase.com/dashboard")) return "panel adresi girilmiş; Project URL (https://xxxx.supabase.co) olmalı";
  if (u.startsWith("eyJ") || u.startsWith("sb_")) return "URL yerine anahtar girilmiş";
  if (u.startsWith("postgres")) return "veritabanı bağlantı metni girilmiş; Project URL olmalı";
  if (!u.startsWith("https://")) return "https:// ile başlamıyor";
  return "biçim tanınmadı; Project Settings > Data API > Project URL değerini kopyalayın";
}

/** Her iki anahtarla küçük bir sorgu dener; yalnızca başarı ve hata mesajını döndürür. */
async function dbCheck() {
  const test = async (key: string) => {
    try {
      const c = createClient(env.supabaseUrl, key, { auth: { persistSession: false } });
      const { error, status } = await c.from("products").select("id").limit(1);
      return error ? `hata (HTTP ${status}): ${[error.code, error.message, error.hint].filter(Boolean).join(" · ") || "ayrıntı yok"}` : "tamam";
    } catch (e) {
      return `hata: ${e instanceof Error ? e.message : String(e)}`;
    }
  };
  return {
    anonAnahtar: await test(env.supabaseAnonKey),
    gizliAnahtar: await test(env.supabaseServiceKey),
    anahtarTurleri: `${kind(env.supabaseAnonKey)} + ${kind(env.supabaseServiceKey)}`,
  };
}

const kind = (k: string) => (k.startsWith("sb_publishable_") ? "publishable" : k.startsWith("sb_secret_") ? "secret" : k.startsWith("eyJ") ? "legacy-jwt" : "tanınmayan");

async function scrapeTest(raw: string) {
  try {
    const n = normalizeProductUrl(raw);
    const html = await fetchHtml(n.canonicalUrl);
    const out: Record<string, unknown> = { bolge: process.env.VERCEL_REGION ?? "yerel", sayfa: describePage(html) };
    try {
      const p = parseHtml(n.store, html, n.canonicalUrl, n.externalId);
      out.sonuc = { baslik: p.title, fiyat: p.price, ustuCizili: p.listPrice, stok: p.inStock };
    } catch (e) {
      out.hata = e instanceof Error ? e.message : String(e);
      out.isaretler = Object.fromEntries(
        ["sellingPrice", "application/ld+json", "__envoy", "__PRODUCT_DETAIL_APP_INITIAL_STATE__", "captcha", "challenge"].map((k) => [k, html.includes(k)]),
      );
    }
    return out;
  } catch (e) {
    return { bolge: process.env.VERCEL_REGION ?? "yerel", hata: e instanceof Error ? e.message : String(e) };
  }
}

const PROBES: Record<string, { url: string; cookie?: string }> = {
  hepsiburada: { url: "https://www.hepsiburada.com/bepanthol-cilt-bakim-kremi-30-gr-provitamin-b5-ile-normal-cilt-icin-nemlendirici-etki-p-SGBE359-30" },
  n11: { url: "https://www.n11.com/urun/bepanthol-sensiderm-egzama-krem-50-g-1675564" },
};

async function probeStores() {
  const out: Record<string, unknown> = { bolge: process.env.VERCEL_REGION ?? "yerel" };
  for (const [name, p] of Object.entries(PROBES)) {
    try {
      const res = await fetch(p.url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "tr-TR,tr;q=0.9",
        },
        redirect: "follow",
      });
      const html = await res.text();
      const ld = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
      const productLd = ld.find((x) => /"@type"\s*:\s*"Product"/.test(x));
      out[name] = {
        durum: res.status,
        sayfa: describePage(html),
        jsonLdUrun: Boolean(productLd),
        jsonLdFiyat: productLd?.match(/"price"\s*:\s*"?([\d.,]+)/)?.[1] ?? null,
        ornek: productLd ? productLd.replace(/\s+/g, " ").slice(0, 600) : null,
      };
    } catch (e) {
      out[name] = { hata: e instanceof Error ? e.message : String(e) };
    }
  }
  return out;
}
