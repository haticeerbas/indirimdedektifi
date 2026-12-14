import { describe, expect, it } from "vitest";
import { alertMessage, alertSubject } from "@/lib/email";
import { STALE_AFTER_DAYS, staleDays } from "@/lib/stale";

const NOW = Date.parse("2026-12-14T12:00:00Z");
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

describe("eski veri uyarısı", () => {
  it("eklentiyle toplanan üründe eşikten eski veriyi gün sayısıyla bildirir", () => {
    expect(staleDays("n11", daysAgo(STALE_AFTER_DAYS), NOW)).toBe(STALE_AFTER_DAYS);
    expect(staleDays("hepsiburada", daysAgo(6), NOW)).toBe(6);
  });

  it("eşikten yeni veride uyarı vermez", () => {
    expect(staleDays("amazon", daysAgo(STALE_AFTER_DAYS - 1), NOW)).toBeNull();
  });

  it("Trendyol'da uyarı vermez (orada kaldırılma sunucu kontrolüyle bulunur)", () => {
    expect(staleDays("trendyol", daysAgo(10), NOW)).toBeNull();
  });

  it("e-posta, kaldırılma yerine 'fiyat gelmedi' diye açıklar", () => {
    const mail = { to: "a@b.c", kind: "unavailable" as const, productTitle: "Samsung 55 inç LED TV", productId: "1", price: 20000, staleDays: 4 };
    expect(alertSubject(mail)).toContain("Güncel fiyat alınamıyor");
    expect(alertMessage(mail)).toContain("4 gündür fiyat gelmedi");
  });
});
