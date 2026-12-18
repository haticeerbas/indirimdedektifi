import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeDiscount, DAY } from "@/lib/detector";
import type { PriceSnapshot, Product } from "@/lib/types";

/**
 * ŞİKÂYET DİLEKÇESİ
 * Sahte ya da şişirilmiş indirimde dilekçe her zaman üretilmeli: Gemini yoksa veya hata verirse
 * sabit şablon devreye girer. Gerçek indirimde dilekçe üretilmez.
 */

const NOW = Date.now();
const snap = (daysAgo: number, price: number, list: number | null = null): PriceSnapshot => ({
  price,
  listPrice: list,
  inStock: true,
  capturedAt: new Date(NOW - daysAgo * DAY).toISOString(),
});

// 30 gün boyunca 1.000 TL; son 3 gündür üstü çizili 2.000 TL ile "%50 indirim" ama fiyat yine 1.000 TL → SAHTE
const fakeHistory = [...Array.from({ length: 28 }, (_, i) => snap(30 - i, 1000)), snap(3, 1000, 2000), snap(0, 1000, 2000)];
// 30 gün boyunca 1.000 TL; son 3 gündür 1.000 yerine 700 TL → GERÇEK %30
const genuineHistory = [...Array.from({ length: 28 }, (_, i) => snap(30 - i, 1000)), snap(3, 700, 1000), snap(0, 700, 1000)];

const product: Product = {
  id: "p1",
  store: "trendyol",
  externalId: "123",
  url: "https://www.trendyol.com/marka/kulaklik-p-123",
  title: "Örnek Kablosuz Kulaklık",
  brand: null,
  imageUrl: null,
  category: null,
  currentPrice: 1000,
  listPrice: 2000,
  currency: "TRY",
  inStock: true,
  lastCheckedAt: new Date(NOW).toISOString(),
  createdAt: new Date(NOW - 30 * DAY).toISOString(),
  matchGroup: null,
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.doUnmock("@google/genai");
  vi.doUnmock("@/lib/repo");
  vi.doUnmock("@/lib/ai-cache");
});

describe("şikâyet dilekçesi", () => {
  it("örnek geçmiş gerçekten sahte ve gerçek kararlarını veriyor (testin ön koşulu)", () => {
    expect(analyzeDiscount(fakeHistory).verdict).toBe("fake");
    expect(analyzeDiscount(genuineHistory).verdict).toBe("genuine");
  });

  it("şablon; ürünü, bağlantıyı, fiyatları, yönetmelik maddesini ve kişisel bilgi yer tutucularını içerir", async () => {
    const { complaintTemplate } = await import("@/lib/ai");
    const text = complaintTemplate(product, analyzeDiscount(fakeHistory));
    expect(text).toContain("T.C. TİCARET BAKANLIĞI");
    expect(text).toContain(product.title);
    expect(text).toContain(product.url);
    expect(text).toMatch(/2\.000/); // üstü çizili fiyat
    expect(text).toMatch(/1\.000/); // son 10 günün en düşük fiyatı
    expect(text).toContain("14/3");
    expect(text).toContain("son 10 gün");
    expect(text).toContain("[AD SOYAD]");
    expect(text).toContain("[İLETİŞİM BİLGİSİ]");
  });

  it("Gemini anahtarı yoksa şablonu döndürür", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const { complaintDraft, complaintTemplate } = await import("@/lib/ai");
    const a = analyzeDiscount(fakeHistory);
    const out = await complaintDraft(product, a);
    expect(out.byAi).toBe(false);
    expect(out.text).toBe(complaintTemplate(product, a));
  });

  it("Gemini hata verirse yine şablonu döndürür", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-anahtari");
    vi.doMock("@google/genai", () => ({
      GoogleGenAI: class {
        models = { generateContent: async () => { throw new Error("kota doldu"); } };
      },
    }));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { complaintDraft } = await import("@/lib/ai");
    const out = await complaintDraft(product, analyzeDiscount(fakeHistory));
    expect(out.byAi).toBe(false);
    expect(out.text).toContain("[AD SOYAD]");
  });

  async function callRoute(snapshots: PriceSnapshot[]) {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.doMock("@/lib/repo", () => ({ repo: { getProduct: async () => ({ product, snapshots }) } }));
    vi.doMock("@/lib/ai-cache", () => ({
      cached: (_id: string, _kind: string, _key: string, produce: () => Promise<unknown>) => produce(),
      cachedOrTemplate: (_id: string, _kind: string, _key: string, produce: () => Promise<unknown>) => produce(),
    }));
    const { POST } = await import("@/app/api/products/[id]/complaint/route");
    const res = await POST(new Request("http://localhost/api/products/p1/complaint", { method: "POST" }), {
      params: Promise.resolve({ id: "p1" }),
    } as never);
    return { status: res.status, body: (await res.json()) as { text?: string; error?: string } };
  }

  it("sahte indirimde dilekçe üretir (sitedeki 'Şikâyet dilekçesi hazırla' düğmesinin çağırdığı uç)", async () => {
    const { status, body } = await callRoute(fakeHistory);
    expect(status).toBe(200);
    expect(body.text).toContain("14/3");
    expect(body.text).toContain(product.title);
  });

  it("gerçek indirimde dilekçe üretmez", async () => {
    const { status, body } = await callRoute(genuineHistory);
    expect(status).toBe(400);
    expect(body.error).toContain("yanıltıcı indirim tespit edilmedi");
  });
});
