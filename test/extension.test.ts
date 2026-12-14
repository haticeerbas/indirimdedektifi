// @vitest-environment jsdom
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { extract, parsePrice } = require("../extension/extract.js");

/** Sayfa yapıları, mağazaların gerçek ürün sayfalarında incelenen alanlara göre hazırlandı. */
function page(html: string, url: string) {
  document.documentElement.innerHTML = html;
  return extract(document, new URL(url));
}

const ld = (price: string, name: string) =>
  `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"${name}","brand":{"name":"Bepanthol"},"image":"https://cdn.example.com/a.jpg","offers":{"@type":"Offer","price":"${price}","priceCurrency":"TRY","availability":"https://schema.org/InStock"}}</script>`;

describe("eklenti fiyat okuyucu", () => {
  it("Hepsiburada: JSON-LD fiyatı ve prev-price alanını okur", () => {
    const r = page(
      `<head>${ld("230.00", "Bepanthol Cilt Bakım Kremi 30 gr")}</head><body><div data-test-id="prev-price">235 TL</div><div data-test-id="price-current-price">230,00 TL</div></body>`,
      "https://www.hepsiburada.com/bepanthol-cilt-bakim-kremi-30-gr-p-SGBE359-30",
    );
    expect(r).toMatchObject({ store: "hepsiburada", price: 230, listPrice: 235, title: "Bepanthol Cilt Bakım Kremi 30 gr", inStock: true });
  });

  it("Hepsiburada: -pm- ile biten satıcı ürün sayfasını da tanır", () => {
    const r = page(
      `<head>${ld("1499.00", "Captain Sumo 8000 Surf Olta Makinesi")}</head><body><div data-test-id="price-current-price">1.499,00 TL</div></body>`,
      "https://www.hepsiburada.com/captain-sumo-8000-surf-olta-makinesi-yuksek-kalite-grafit-malzeme-7-1bb-bilye-sayisi-pm-HB00000UFLHM",
    );
    expect(r).toMatchObject({ store: "hepsiburada", price: 1499, title: "Captain Sumo 8000 Surf Olta Makinesi" });
  });

  it("n11: JSON-LD fiyatı ve oldPrice alanını okur", () => {
    const r = page(
      `<head>${ld("369.77", "Bepanthol Sensiderm Egzama Krem 50 G Fiyatları ve Özellikleri")}</head><body><span class="oldPrice unDecoration">462,21 TL</span><div class="newPrice"><ins>369,77 TL</ins></div></body>`,
      "https://www.n11.com/urun/bepanthol-sensiderm-egzama-krem-50-g-1675564?magaza=x",
    );
    expect(r).toMatchObject({ store: "n11", price: 369.77, listPrice: 462.21 });
  });

  it("Amazon: priceToPay ve basisPrice alanlarını okur", () => {
    const r = page(
      `<body><span id="productTitle"> Bepanthol Onarıcı Bakım Merhemi 50 g </span><div id="corePriceDisplay_desktop_feature_div"><span class="a-price priceToPay"><span class="a-offscreen">189,90 TL</span></span><span class="basisPrice"><span class="a-price a-text-price"><span class="a-offscreen">249,90 TL</span></span></span></div><div id="availability">Stokta var.</div></body>`,
      "https://www.amazon.com.tr/Bepanthol/dp/B07HRZ3V1M?th=1",
    );
    expect(r).toMatchObject({ store: "amazon", price: 189.9, listPrice: 249.9, title: "Bepanthol Onarıcı Bakım Merhemi 50 g" });
  });

  it("Trendyol'da yalnızca karar gösterir (fiyatı sunucu toplar)", () => {
    expect(page("<body></body>", "https://www.trendyol.com/goodcare/hasta-bezi-p-237748901")).toMatchObject({ serverCollected: true });
  });

  it("ürün sayfası olmayan adreslerde çalışmaz", () => {
    expect(page("<body></body>", "https://www.hepsiburada.com/ara?q=krem")).toBeNull();
    expect(page("<body></body>", "https://www.example.com/")).toBeNull();
  });

  it("fiyat bulunamazsa göndermez", () => {
    expect(page("<body><h1>Ürün</h1></body>", "https://www.n11.com/urun/x-123")).toMatchObject({ price: null });
  });

  it("fiyatı kaldırılmış tükenen üründe yalnızca stok bilgisini gönderir", () => {
    const r = page("<body><main><h1>Samsung 55 inç LED TV</h1><p>Bu ürün tükendi</p></main></body>", "https://www.n11.com/urun/samsung-55-led-tv-123456");
    expect(r).toMatchObject({ store: "n11", title: "Samsung 55 inç LED TV", price: null, inStock: false });
  });

  it("JSON-LD 'OutOfStock' diyorsa fiyat olmasa da stok bilgisini gönderir", () => {
    const outLd = `<script type="application/ld+json">{"@type":"Product","name":"Brother Yazıcı","offers":{"@type":"Offer","availability":"https://schema.org/OutOfStock"}}</script>`;
    const r = page(`<head>${outLd}</head><body></body>`, "https://www.hepsiburada.com/brother-yazici-p-HBC00001ABC");
    expect(r).toMatchObject({ store: "hepsiburada", title: "Brother Yazıcı", price: null, inStock: false });
  });

  it("Türkçe fiyat biçimlerini çözer", () => {
    expect(parsePrice("1.299,90 TL")).toBe(1299.9);
    expect(parsePrice("235 TL")).toBe(235);
    expect(parsePrice("12.499")).toBe(12499);
  });
});
