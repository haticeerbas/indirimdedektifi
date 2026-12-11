import { describe, expect, it } from "vitest";
import { analyzeDiscount, DAY } from "@/lib/detector";
import { forecast } from "@/lib/forecast";
import type { PriceSnapshot } from "@/lib/types";

const NOW = Date.parse("2026-12-20T12:00:00Z");
/** daysAgo: kaç gün önce; list: üstü çizili fiyat */
const snap = (daysAgo: number, price: number, list: number | null = null): PriceSnapshot => ({
  price,
  listPrice: list,
  inStock: true,
  capturedAt: new Date(NOW - daysAgo * DAY).toISOString(),
});

describe("analyzeDiscount", () => {
  it("bindirim sonrası indirimi SAHTE olarak işaretler", () => {
    // 40-20 gün önce 1000 TL, 19-6 gün önce 1500 TL'ye zam, bugün "%40 indirim" ile 900... değil: 1000 TL
    const history = [
      snap(40, 1000),
      snap(30, 1000),
      snap(20, 1000),
      snap(15, 1500),
      snap(8, 1500),
      snap(5, 1000, 1700),
      snap(0, 1000, 1700),
    ];
    const a = analyzeDiscount(history);
    expect(a.verdict).toBe("fake");
    expect(a.referencePrice).toBe(1000);
    expect(a.realPct).toBe(0);
    expect(Math.round(a.claimedPct! * 100)).toBe(41);
    expect(a.priceHike).toMatchObject({ fromPrice: 1000, toPrice: 1500 });
    expect(a.listPriceNeverCharged).toBe(true);
    expect(a.discountStartedAt).toBe(history[5].capturedAt);
    expect(a.summary).toContain("bindirim");
  });

  it("gerçek indirimi GERÇEK olarak kabul eder", () => {
    const a = analyzeDiscount([snap(35, 2000), snap(20, 2000), snap(10, 2000), snap(0, 1500, 2000)]);
    expect(a.verdict).toBe("genuine");
    expect(a.realPct).toBeCloseTo(0.25);
  });

  it("iddiadan çok düşük gerçek indirimi ŞİŞİRİLMİŞ sayar", () => {
    // son 10 günlük pencerenin başında 1100 geçerli; şimdi 1000, iddia: 2000'den %50
    const a = analyzeDiscount([snap(28, 1300), snap(18, 1100), snap(9, 1300), snap(0, 1000, 2000)]);
    expect(a.verdict).toBe("inflated");
    expect(a.referencePrice).toBe(1100);
    expect(a.realPct).toBeCloseTo(0.0909, 3);
  });

  it("indirim iddiası yoksa no_claim döner", () => {
    expect(analyzeDiscount([snap(3, 500), snap(0, 450)]).verdict).toBe("no_claim");
  });

  it("indirimden önce yeterli veri yoksa karar vermez", () => {
    const a = analyzeDiscount([snap(3, 1000), snap(0, 800, 1000)]);
    expect(a.verdict).toBe("insufficient_data");
    expect(a.coverageDays).toBe(3);
  });

  it("10 günden eski kayıtları yasal pencereye dahil etmez ama pencere başındaki fiyatı taşır", () => {
    // 60 gün önce 500 TL'ydi (pencere dışı), 45 gün önce 1000'e çıktı ve öyle kaldı
    const a = analyzeDiscount([snap(60, 500), snap(45, 1000), snap(0, 800, 1000)]);
    expect(a.referencePrice).toBe(1000); // 500 pencere dışında kaldı
    expect(a.verdict).toBe("genuine");
  });

  it("1 Ağustos 2026 kuralı: 10 günden önce yapılan zam yasal pencerenin dışında kalır", () => {
    // 25 gün önce 1000'den 1500'e zam; indirim 5 gün önce başladı. Pencere: 15-5 gün önce, hep 1500.
    // Eski 30 günlük kuralda referans 1000 olurdu (sahte); yeni kuralda referans 1500.
    const a = analyzeDiscount([snap(40, 1000), snap(25, 1500), snap(18, 1500), snap(12, 1500), snap(5, 1000, 1700), snap(0, 1000, 1700)]);
    expect(a.referencePrice).toBe(1500);
    expect(a.realPct).toBeCloseTo(0.3333, 3);
    expect(a.verdict).toBe("genuine");
    expect(a.priceHike).toBeNull();
  });

  it("indirim başlangıcı, aynı üstü çizili fiyatın görüldüğü ilk gündür", () => {
    // 10 günlük indirim boyunca fiyat 900 -> referans indirimin başladığı günden önceki 10 güne bakar
    const a = analyzeDiscount([snap(40, 1200), snap(25, 1200), snap(10, 900, 1200), snap(5, 900, 1200), snap(0, 900, 1200)]);
    expect(a.referencePrice).toBe(1200);
    expect(a.verdict).toBe("genuine");
  });
});

describe("forecast", () => {
  const now = new Date(NOW);
  it("geçmişin dibindeki fiyat için AL önerir", () => {
    const hist = [snap(60, 1500), snap(45, 1400), snap(30, 1450), snap(20, 1500), snap(10, 1480), snap(0, 1100)];
    const f = forecast(hist, { store: "trendyol", now });
    expect(f.action).toBe("al");
    expect(f.stats.percentile).toBe(0);
  });

  it("pahalı ve düşüş eğilimindeki fiyat için BEKLE önerir", () => {
    const hist = [snap(80, 900), snap(60, 950), snap(13, 1500), snap(9, 1450), snap(5, 1400), snap(0, 1350)];
    const f = forecast(hist, { store: "amazon", verdict: "fake", now });
    expect(f.action).toBe("bekle");
    expect(f.reasons.length).toBeGreaterThan(1);
  });

  it("veri azsa nötr ve düşük güvenle döner", () => {
    const f = forecast([snap(1, 100), snap(0, 90)], { store: "trendyol", now });
    expect(f.action).toBe("notr");
    expect(f.confidence).toBeLessThan(0.2);
  });

  it("yaklaşan kampanyayı bulur", () => {
    const f = forecast([snap(20, 100), snap(10, 100), snap(5, 100), snap(2, 100), snap(0, 100)], {
      store: "trendyol",
      now: new Date("2026-11-01T10:00:00Z"),
    });
    expect(f.stats.nextCampaign?.name).toBe("11.11");
  });
});
