import { describe, expect, it } from "vitest";
import { decideAlerts } from "@/lib/alerts";
import { similarity } from "@/lib/matching";

const watch = { targetPrice: null, notifyOnDrop: true, notifyOnFake: true, lastNotifiedPrice: null, lastNotifiedVerdict: null };

describe("decideAlerts", () => {
  it("hedef fiyata inince target_hit üretir", () => {
    expect(decideAlerts({ price: 900, previousPrice: 1000, verdict: "no_claim", watch: { ...watch, targetPrice: 950 } })).toEqual([
      "target_hit",
    ]);
  });

  it("aynı fiyat için ikinci kez bildirim göndermez", () => {
    const w = { ...watch, targetPrice: 950, lastNotifiedPrice: 900 };
    expect(decideAlerts({ price: 900, previousPrice: 900, verdict: "no_claim", watch: w })).toEqual([]);
  });

  it("küçük oynamalarda price_drop üretmez, %3 ve üzerinde üretir", () => {
    expect(decideAlerts({ price: 990, previousPrice: 1000, verdict: "no_claim", watch })).toEqual([]);
    expect(decideAlerts({ price: 960, previousPrice: 1000, verdict: "no_claim", watch })).toEqual(["price_drop"]);
  });

  it("sahte indirimi her karar değişiminde bir kez bildirir", () => {
    expect(decideAlerts({ price: 1000, previousPrice: 1000, verdict: "fake", watch })).toEqual(["fake_discount"]);
    expect(decideAlerts({ price: 1000, previousPrice: 1000, verdict: "fake", watch: { ...watch, lastNotifiedVerdict: "fake" } })).toEqual([]);
  });

  it("stoktan çıkınca bir kez out_of_stock üretir, fiyat bildirimlerini atlar", () => {
    expect(decideAlerts({ price: 500, previousPrice: 1000, verdict: "no_claim", inStock: false, previousInStock: true, watch })).toEqual([
      "out_of_stock",
    ]);
    expect(decideAlerts({ price: 1000, previousPrice: 1000, verdict: "no_claim", inStock: false, previousInStock: false, watch })).toEqual([]);
  });

  it("yeniden stoğa girince back_in_stock üretir", () => {
    expect(decideAlerts({ price: 1000, previousPrice: 1000, verdict: "no_claim", inStock: true, previousInStock: false, watch })).toEqual([
      "back_in_stock",
    ]);
  });

  it("ilk kayıtta stok bildirimi üretmez", () => {
    expect(decideAlerts({ price: 1000, previousPrice: null, verdict: "no_claim", inStock: false, previousInStock: null, watch })).toEqual([]);
  });

  it("kullanıcı kapattıysa bildirim üretmez", () => {
    const w = { ...watch, notifyOnDrop: false, notifyOnFake: false };
    expect(decideAlerts({ price: 500, previousPrice: 1000, verdict: "fake", watch: w })).toEqual([]);
  });
});

describe("similarity", () => {
  it("aynı ürünün farklı mağaza başlıklarını yakın bulur", () => {
    const s = similarity("Philips Airfryer XXL HD9650/90 Fritöz Siyah", "Philips HD9650/90 Airfryer XXL Sıcak Hava Fritözü");
    expect(s).toBeGreaterThan(0.4);
  });
  it("farklı ürünleri uzak bulur", () => {
    expect(similarity("Philips Airfryer XXL", "Samsung Galaxy S24 128 GB")).toBeLessThan(0.1);
  });
});
