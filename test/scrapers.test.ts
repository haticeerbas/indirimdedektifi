import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parsePrice } from "@/lib/price";
import { parseAmazon } from "@/lib/scrapers/amazon";
import { BlockedError } from "@/lib/scrapers/errors";
import { extractEmbeddedState, parseTrendyol } from "@/lib/scrapers/trendyol";
import { normalizeProductUrl, UnsupportedUrlError } from "@/lib/scrapers/url";

const fixture = (name: string) => readFileSync(join(__dirname, "fixtures", name), "utf8");

describe("parsePrice", () => {
  it.each([
    ["1.299,99 TL", 1299.99],
    ["₺849", 849],
    ["1299.90", 1299.9],
    ["1.299", 1299],
    ["12.499,00 TL", 12499],
    ["49,90", 49.9],
    ["1,299.50", 1299.5],
    [2599.9, 2599.9],
  ])("%s -> %s", (input, expected) => {
    expect(parsePrice(input)).toBe(expected);
  });

  it("geçersiz değerlerde null döner", () => {
    expect(parsePrice("")).toBeNull();
    expect(parsePrice("Fiyat yok")).toBeNull();
    expect(parsePrice(0)).toBeNull();
    expect(parsePrice(undefined)).toBeNull();
  });
});

describe("normalizeProductUrl", () => {
  it("Hepsiburada -p- ve -pm- (satıcı) ürün adreslerini tanır", () => {
    expect(normalizeProductUrl("https://www.hepsiburada.com/bepanthol-cilt-bakim-kremi-30-gr-p-SGBE359-30?magaza=x")).toMatchObject({
      store: "hepsiburada",
      externalId: "SGBE359-30",
    });
    expect(
      normalizeProductUrl("https://www.hepsiburada.com/captain-sumo-8000-surf-olta-makinesi-yuksek-kalite-grafit-malzeme-7-1bb-bilye-sayisi-pm-HB00000UFLHM"),
    ).toMatchObject({ store: "hepsiburada", externalId: "HB00000UFLHM" });
  });

  it("Trendyol takip parametrelerini atar", () => {
    const n = normalizeProductUrl("https://www.trendyol.com/ornek/kulaklik-x200-p-765727212?boutiqueId=61&merchantId=968&sav=true");
    expect(n).toEqual({
      store: "trendyol",
      externalId: "765727212",
      canonicalUrl: "https://www.trendyol.com/ornek/kulaklik-x200-p-765727212",
    });
  });

  it("Amazon bağlantısını /dp/ASIN biçimine indirger", () => {
    const n = normalizeProductUrl("amazon.com.tr/Ornek-Kahve/dp/b0chx1w1xy/ref=sr_1_3?keywords=kahve");
    expect(n.store).toBe("amazon");
    expect(n.externalId).toBe("B0CHX1W1XY");
    expect(n.canonicalUrl).toBe("https://www.amazon.com.tr/dp/B0CHX1W1XY");
  });

  it("desteklenmeyen siteleri reddeder", () => {
    expect(() => normalizeProductUrl("https://www.ciceksepeti.com/x-kcm123")).toThrow(UnsupportedUrlError);
    expect(() => normalizeProductUrl("https://www.hepsiburada.com/ara?q=olta")).toThrow(UnsupportedUrlError);
    expect(() => normalizeProductUrl("https://www.trendyol.com/sr?q=kulaklik")).toThrow(UnsupportedUrlError);
  });
});

describe("parseTrendyol", () => {
  it("gömülü ürün durumundan fiyatları okur", () => {
    const p = parseTrendyol(fixture("trendyol-product.html"), "https://www.trendyol.com/x-p-765727212", "765727212");
    expect(p.price).toBe(1299.9);
    expect(p.listPrice).toBe(2599.9);
    expect(p.brand).toBe("Örnek");
    expect(p.category).toBe("Bluetooth Kulaklık");
    expect(p.imageUrl).toBe("https://cdn.dsmcdn.com/ty100/product/media/images/x200.jpg");
    expect(p.inStock).toBe(true);
  });

  it("metin içindeki süslü parantezler JSON çıkarımını bozmaz", () => {
    const state = extractEmbeddedState(fixture("trendyol-product.html"));
    expect((state?.product as { id: number }).id).toBe(765727212);
  });

  it("gömülü durum yoksa JSON-LD ve HTML'e düşer", () => {
    const html = fixture("trendyol-product.html").replace(/<script>window\.__PRODUCT[\s\S]*?<\/script>/, "");
    const p = parseTrendyol(html, "u", "1");
    expect(p.price).toBe(1299.9);
    expect(p.listPrice).toBe(2599.9); // .prc-org alanından
    expect(p.title).toBe("Örnek Kulaklık X200 Kablosuz");
  });
});

describe("parseAmazon", () => {
  it("fiyat, önceki fiyat ve ürün bilgilerini okur", () => {
    const p = parseAmazon(fixture("amazon-product.html"), "https://www.amazon.com.tr/dp/B0CHX1W1XY", "B0CHX1W1XY");
    expect(p.price).toBe(3749);
    expect(p.listPrice).toBe(4999);
    expect(p.title).toBe("Örnek Kahve Makinesi K5, 1450 W, Siyah");
    expect(p.brand).toBe("Örnek");
    expect(p.category).toBe("Kahve Makineleri");
    expect(p.imageUrl).toBe("https://m.media-amazon.com/images/I/k5.jpg");
    expect(p.inStock).toBe(true);
  });

  it("CAPTCHA sayfasını engelleme olarak tanır", () => {
    expect(() => parseAmazon("<html>Robot Check captchacharacters</html>", "u", "x")).toThrow(BlockedError);
  });
});
