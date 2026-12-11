import { describe, expect, it } from "vitest";
import { extractUrl, isShortLink, resolveShortLink } from "@/lib/scrapers/shortlink";
import { UnsupportedUrlError } from "@/lib/scrapers/url";

const PRODUCT = "https://www.trendyol.com/marka/urun-adi-p-765727212?boutiqueId=61&merchantId=968";

/** Verilen adres → yanıt eşlemesiyle sahte fetch. */
function fakeFetch(routes: Record<string, { status: number; location?: string; body?: string }>): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const r = routes[String(input)];
    if (!r) throw new Error(`beklenmeyen istek: ${String(input)}`);
    return new Response(r.body ?? null, { status: r.status, headers: r.location ? { location: r.location } : {} });
  }) as typeof fetch;
}

describe("extractUrl", () => {
  it("uygulamanın paylaşım metninden bağlantıyı ayıklar", () => {
    expect(extractUrl("Bu ürünü Trendyol'da gördüm, beğeneceğini düşünüyorum: https://ty.gl/i5m7o3ln35jmh")).toBe("https://ty.gl/i5m7o3ln35jmh");
  });
  it("sondaki noktalama işaretini atar, düz bağlantıyı aynen bırakır", () => {
    expect(extractUrl("Bak: https://ty.gl/abc123.")).toBe("https://ty.gl/abc123");
    expect(extractUrl(`  ${PRODUCT}  `)).toBe(PRODUCT);
  });
});

describe("resolveShortLink", () => {
  it("kısa olmayan bağlantıya dokunmaz ve istek atmaz", async () => {
    expect(await resolveShortLink(PRODUCT, fakeFetch({}))).toBe(PRODUCT);
    expect(isShortLink(PRODUCT)).toBe(false);
  });

  it("ty.gl yönlendirmesini ürün adresine kadar izler", async () => {
    const f = fakeFetch({ "https://ty.gl/abc": { status: 302, location: PRODUCT } });
    expect(await resolveShortLink("https://ty.gl/abc", f)).toBe(PRODUCT);
  });

  it("yönlendirme sayfasının gövdesindeki ürün adresini bulur", async () => {
    const body = `<html><head><meta property="al:web:url" content="${PRODUCT.replace(/&/g, "&amp;")}"></head></html>`;
    const f = fakeFetch({ "https://ty.gl/xyz": { status: 200, body } });
    expect(await resolveShortLink("https://ty.gl/xyz", f)).toBe(PRODUCT);
  });

  it("ara yönlendirme servisini (Adjust) izleyip ürün adresine ulaşır", async () => {
    const adjust = "https://app.adjust.com/25l4ri4o?campaign=share";
    const f = fakeFetch({
      "https://ty.gl/adj": { status: 302, location: adjust },
      [adjust]: { status: 302, location: PRODUCT },
    });
    expect(await resolveShortLink("https://ty.gl/adj", f)).toBe(PRODUCT);
  });

  it("yönlendirme adresinin içine kodlanmış ürün adresini bulur", async () => {
    const intent = `intent://product#Intent;scheme=ty;S.browser_fallback_url=${encodeURIComponent(PRODUCT)};end`;
    const f = fakeFetch({ "https://ty.gl/app": { status: 302, location: intent } });
    expect(await resolveShortLink("https://ty.gl/app", f)).toBe(PRODUCT);
  });

  it("iç ağ adreslerine yönlendirmeyi izlemez", async () => {
    const f = fakeFetch({ "https://ty.gl/ic": { status: 302, location: "https://127.0.0.1/admin" } });
    await expect(resolveShortLink("https://ty.gl/ic", f)).rejects.toBeInstanceOf(UnsupportedUrlError);
  });

  it("ürün olmayan bir sayfaya açılırsa anlaşılır bir hata verir", async () => {
    const f = fakeFetch({ "https://ty.gl/bos": { status: 302, location: "https://www.trendyol.com/sr?q=olta" } });
    await expect(resolveShortLink("https://ty.gl/bos", f)).rejects.toBeInstanceOf(UnsupportedUrlError);
  });
});
