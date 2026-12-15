import { describe, expect, it } from "vitest";
import { DAY } from "@/lib/detector";
import { decideObservation, ObservationSchema, rateLimited } from "@/lib/observe";
import { normalizeProductUrl, UnsupportedUrlError } from "@/lib/scrapers/url";
import type { PriceSnapshot } from "@/lib/types";

const NOW = Date.parse("2026-12-06T12:00:00Z");
const obs = (o: Record<string, unknown> = {}) =>
  ObservationSchema.parse({
    url: "https://www.hepsiburada.com/bepanthol-cilt-bakim-kremi-30-gr-p-SGBE359-30?magaza=Bepanthol",
    title: "Bepanthol Cilt Bakım Kremi 30 gr",
    price: 230,
    listPrice: 235,
    inStock: true,
    ...o,
  });
const last = (price: number, minutesAgo: number, listPrice: number | null = 235): PriceSnapshot => ({
  price,
  listPrice,
  inStock: true,
  capturedAt: new Date(NOW - minutesAgo * 60_000).toISOString(),
});

describe("normalizeProductUrl (yeni mağazalar)", () => {
  it("Hepsiburada adresini temizler", () => {
    expect(normalizeProductUrl("https://www.hepsiburada.com/bepanthol-krem-p-SGBE359-30?magaza=X&wt_ref=1")).toEqual({
      store: "hepsiburada",
      externalId: "SGBE359-30",
      canonicalUrl: "https://www.hepsiburada.com/bepanthol-krem-p-SGBE359-30",
    });
  });
  it("n11 adresini temizler", () => {
    expect(normalizeProductUrl("https://www.n11.com/urun/bepanthol-sensiderm-egzama-krem-50-g-1675564?magaza=mutlufiyatlar")).toEqual({
      store: "n11",
      externalId: "1675564",
      canonicalUrl: "https://www.n11.com/urun/bepanthol-sensiderm-egzama-krem-50-g-1675564",
    });
  });
  it("arama sayfalarını reddeder", () => {
    expect(() => normalizeProductUrl("https://www.hepsiburada.com/ara?q=krem")).toThrow(UnsupportedUrlError);
    expect(() => normalizeProductUrl("https://www.n11.com/arama?q=krem")).toThrow(UnsupportedUrlError);
  });
});

describe("decideObservation", () => {
  it("ilk gözlemi kaydeder ve başlığı temizler", () => {
    const d = decideObservation(obs({ title: "Bepanthol Krem Fiyatları ve Özellikleri" }), null, NOW);
    expect(d.action).toBe("save");
    if (d.action === "save") {
      expect(d.product.store).toBe("hepsiburada");
      expect(d.product.title).toBe("Bepanthol Krem");
      expect(d.product.listPrice).toBe(235);
    }
  });

  it("Trendyol gözlemlerini reddeder (sunucu topluyor)", () => {
    expect(decideObservation(obs({ url: "https://www.trendyol.com/x/y-p-123" }), null, NOW).action).toBe("reject");
  });

  it("aynı fiyatı 30 dakika içinde tekrar kaydetmez", () => {
    expect(decideObservation(obs(), last(230, 10), NOW).action).toBe("skip");
    expect(decideObservation(obs(), last(230, 45), NOW).action).toBe("save");
  });

  it("fiyat değiştiyse hemen kaydeder", () => {
    expect(decideObservation(obs({ price: 210 }), last(230, 5), NOW).action).toBe("save");
  });

  it("aşırı fiyat sıçramasını şüpheli sayıp reddeder", () => {
    expect(decideObservation(obs({ price: 20 }), last(230, 60 * 24), NOW).action).toBe("reject");
    expect(decideObservation(obs({ price: 900 }), last(230, DAY / 60_000), NOW).action).toBe("reject");
  });

  it("mantıksız üstü çizili fiyatı yok sayar", () => {
    const d1 = decideObservation(obs({ listPrice: 200 }), null, NOW);
    const d2 = decideObservation(obs({ listPrice: 230 * 50 }), null, NOW);
    expect(d1.action === "save" && d1.product.listPrice).toBeNull();
    expect(d2.action === "save" && d2.product.listPrice).toBeNull();
  });

  it("https olmayan görsel adresini saklamaz", () => {
    const d = decideObservation(obs({ image: "javascript:alert(1)" }), null, NOW);
    expect(d.action === "save" && d.product.imageUrl).toBeNull();
  });

  it("şemaya uymayan veriyi reddeder", () => {
    expect(ObservationSchema.safeParse({ url: "x", title: "", price: -1 }).success).toBe(false);
  });
});

describe("stokta yok bildirimi (fiyat görünmüyor)", () => {
  const stockOnly = () => obs({ price: undefined, listPrice: undefined, inStock: false });

  it("son bilinen fiyatla yalnızca stok durumunu kaydeder", () => {
    const d = decideObservation(stockOnly(), last(230, 600), NOW);
    expect(d.action).toBe("save");
    if (d.action === "save") expect(d.product).toMatchObject({ price: 230, listPrice: 235, inStock: false });
  });

  it("hiç kaydı olmayan üründe fiyatsız bildirimi reddeder", () => {
    expect(decideObservation(stockOnly(), null, NOW).action).toBe("reject");
  });

  it("stokta olduğu söylenen ama fiyatı olmayan bildirimi şemada reddeder", () => {
    expect(ObservationSchema.safeParse({ url: "https://www.n11.com/urun/x-123", title: "Ürün", inStock: true }).success).toBe(false);
  });

  it("stokta yok bilgisini 30 dakika içinde tekrar kaydetmez", () => {
    const out = { ...last(230, 10), inStock: false };
    expect(decideObservation(stockOnly(), out, NOW).action).toBe("skip");
  });
});

describe("rateLimited", () => {
  it("pencere içindeki istek sınırını uygular", () => {
    const key = "test-ip";
    for (let i = 0; i < 3; i++) expect(rateLimited(key, 3, 1000, NOW + i)).toBe(false);
    expect(rateLimited(key, 3, 1000, NOW + 5)).toBe(true);
    expect(rateLimited(key, 3, 1000, NOW + 5000)).toBe(false);
  });
});
