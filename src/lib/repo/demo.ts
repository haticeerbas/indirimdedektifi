import { analyzeDiscount, DAY } from "../detector";
import type { PriceSnapshot, Product, Store, Watch } from "../types";
import type { AlertRow, AnalysisRow, ProductWithAnalysis, Repo } from "./types";

/**
 * DEMO VERİ KAYNAĞI
 * Supabase bağlanmadan sitenin incelenebilmesi için ÖRNEK veriler üretir.
 * Ürünler ve fiyatlar uydurmadır; arayüzde her yerde "örnek veri" uyarısı gösterilir.
 * Üretim deterministiktir (aynı tohum => aynı veri), böylece ekran görüntüleri tutarlı kalır.
 */

export const DEMO_USER_ID = "demo-user";

type Story = "fake_hike" | "fake_never" | "inflated" | "genuine" | "no_claim" | "falling" | "fresh";

interface Seed {
  title: string;
  brand: string;
  store: Store;
  category: string;
  base: number;
  story: Story;
}

const SEEDS: Seed[] = [
  { title: "Örnek Ses Kablosuz Kulaklık ANC 40 saat", brand: "Örnek Ses", store: "trendyol", category: "Elektronik", base: 1899, story: "fake_hike" },
  { title: "Demo Robot Süpürge S7 Lazer Navigasyon", brand: "Demo", store: "amazon", category: "Ev & Yaşam", base: 11499, story: "inflated" },
  { title: "Mutfakçı Airfryer XL 6,2 L Sıcak Hava Fritözü", brand: "Mutfakçı", store: "trendyol", category: "Ev & Yaşam", base: 3299, story: "genuine" },
  { title: "Nabız Akıllı Saat GT 46 mm", brand: "Nabız", store: "trendyol", category: "Elektronik", base: 4599, story: "fake_never" },
  { title: "Kahveci Espresso Makinesi 15 Bar", brand: "Kahveci", store: "amazon", category: "Ev & Yaşam", base: 6799, story: "genuine" },
  { title: "Adım Koşu Ayakkabısı Hafif Taban", brand: "Adım", store: "trendyol", category: "Moda", base: 2499, story: "inflated" },
  { title: "Taşı Laptop Sırt Çantası 15,6 inç", brand: "Taşı", store: "amazon", category: "Moda", base: 899, story: "no_claim" },
  { title: "Kuzey Kapüşonlu Su Geçirmez Mont", brand: "Kuzey", store: "trendyol", category: "Moda", base: 3999, story: "fake_never" },
  { title: "Karıştır Blender Seti 1200 W", brand: "Karıştır", store: "amazon", category: "Ev & Yaşam", base: 2199, story: "fake_hike" },
  { title: "Tık Kablosuz Oyuncu Mouse 26K DPI", brand: "Tık", store: "amazon", category: "Elektronik", base: 1749, story: "genuine" },
  { title: "Esans Eau de Parfum 100 ml", brand: "Esans", store: "trendyol", category: "Kozmetik", base: 1299, story: "inflated" },
  { title: "Minik Bebek Bezi 5 Numara 120 Adet", brand: "Minik", store: "trendyol", category: "Anne & Bebek", base: 949, story: "falling" },
  { title: "Işık Katlanabilir Okuma Lambası", brand: "Işık", store: "amazon", category: "Ev & Yaşam", base: 599, story: "fresh" },
  { title: "Ses Kablosuz Kulaklık ANC 40 Saat Siyah", brand: "Örnek Ses", store: "amazon", category: "Elektronik", base: 1849, story: "genuine" },
];

/** Basit deterministik rastgele sayı üreteci (mulberry32) */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r10 = (n: number) => Math.round(n / 10) * 10 - 0.1; // 1299,90 gibi

function history(seed: Seed, idx: number, now: number): PriceSnapshot[] {
  const rand = rng(idx * 7919 + 17);
  const days = seed.story === "fresh" ? 3 : 90;
  const out: PriceSnapshot[] = [];
  let walk = seed.base;
  for (let d = days; d >= 0; d--) {
    // Gerçekçi görünmesi için arada küçük fiyat oynamaları
    if (rand() < 0.08) walk = seed.base * (0.96 + rand() * 0.08);
    let price = walk;
    let list: number | null = null;
    const b = seed.base;
    switch (seed.story) {
      case "fake_hike":
        if (d <= 19 && d > 7) price = b * 1.45;
        if (d <= 7) {
          price = b * 1.05;
          list = b * 1.85;
        }
        break;
      case "fake_never":
        if (d <= 9) {
          price = b * 1.05;
          list = b * 2.1;
        }
        break;
      case "inflated":
        if (d <= 27 && d > 22) price = b * 0.88;
        if (d <= 6) {
          price = b * 0.8;
          list = b * 1.6;
        }
        break;
      case "genuine":
        if (d <= 5) {
          price = b * 0.72;
          list = b * 1.0;
        }
        break;
      case "falling":
        price = b * (1.25 - (90 - d) * 0.0028) * (0.99 + rand() * 0.02);
        break;
      case "fresh":
        if (d <= 1) {
          price = b * 0.7;
          list = b;
        }
        break;
      case "no_claim":
        break;
    }
    out.push({
      price: r10(price),
      listPrice: list === null ? null : r10(list),
      inStock: true,
      capturedAt: new Date(now - d * DAY - Math.floor(rand() * 3) * 3600_000).toISOString(),
    });
  }
  return out;
}

interface DemoState {
  products: Map<string, Product>;
  snapshots: Map<string, PriceSnapshot[]>;
  watches: Map<string, Watch>;
  alerts: AlertRow[];
}

const g = globalThis as unknown as { __demo?: DemoState };

function state(): DemoState {
  if (g.__demo) return g.__demo;
  // Gün başına sabitlenmiş "şimdi": sayfa yenilendikçe veriler oynamasın
  const now = Math.floor(Date.now() / DAY) * DAY + 9 * 3600_000;
  const products = new Map<string, Product>();
  const snapshots = new Map<string, PriceSnapshot[]>();
  SEEDS.forEach((seed, i) => {
    const id = `demo-${i + 1}`;
    const snaps = history(seed, i, now);
    const last = snaps[snaps.length - 1];
    const externalId = seed.store === "trendyol" ? String(1000 + i) : `DEMO${String(i).padStart(6, "0")}`;
    products.set(id, {
      id,
      store: seed.store,
      externalId,
      url: seed.store === "trendyol" ? `https://www.trendyol.com/ornek/demo-urun-p-${externalId}` : `https://www.amazon.com.tr/dp/${externalId}`,
      title: seed.title,
      brand: seed.brand,
      imageUrl: null,
      category: seed.category,
      currentPrice: last.price,
      listPrice: last.listPrice,
      currency: "TRY",
      inStock: true,
      lastCheckedAt: last.capturedAt,
      createdAt: snaps[0].capturedAt,
      matchGroup: i === 0 || i === 13 ? "demo-group-kulaklik" : null,
      isDemo: true,
    });
    snapshots.set(id, snaps);
  });

  const watches = new Map<string, Watch>();
  ["demo-1", "demo-2", "demo-3", "demo-4", "demo-9", "demo-12", "demo-13"].forEach((pid, i) => {
    const p = products.get(pid)!;
    watches.set(pid, {
      id: `w-${pid}`,
      userId: DEMO_USER_ID,
      productId: pid,
      targetPrice: i === 2 ? Math.round(p.currentPrice * 1.05) : i === 5 ? Math.round(p.currentPrice * 0.9) : null,
      notifyOnDrop: true,
      notifyOnFake: true,
      lastNotifiedPrice: null,
      createdAt: new Date(now - (20 - i) * DAY).toISOString(),
    });
  });

  const alerts: AlertRow[] = [
    { id: "a1", kind: "fake_discount", message: analysisFor("demo-1", snapshots).summary, createdAt: new Date(now - 6 * DAY).toISOString(), productId: "demo-1", productTitle: SEEDS[0].title },
    { id: "a2", kind: "target_hit", message: "Fiyat hedefinizin altına indi.", createdAt: new Date(now - 4 * DAY).toISOString(), productId: "demo-3", productTitle: SEEDS[2].title },
    { id: "a3", kind: "fake_discount", message: analysisFor("demo-9", snapshots).summary, createdAt: new Date(now - 2 * DAY).toISOString(), productId: "demo-9", productTitle: SEEDS[8].title },
  ];

  g.__demo = { products, snapshots, watches, alerts };
  return g.__demo;
}

function analysisFor(id: string, snaps: Map<string, PriceSnapshot[]>) {
  return analyzeDiscount(snaps.get(id)!);
}

function withAnalysis(p: Product): ProductWithAnalysis {
  const s = state();
  const a = analyzeDiscount(s.snapshots.get(p.id)!);
  const row: AnalysisRow = {
    productId: p.id,
    verdict: a.verdict,
    claimedPct: a.claimedPct,
    realPct: a.realPct,
    referencePrice: a.referencePrice,
    priceHike: Boolean(a.priceHike),
    summary: a.summary,
    updatedAt: p.lastCheckedAt,
  };
  return { ...p, analysis: row };
}

export const demoRepo: Repo = {
  async stats() {
    const s = state();
    const rows = [...s.products.values()].map(withAnalysis);
    const decided = rows.filter((r) => ["genuine", "inflated", "fake"].includes(r.analysis!.verdict));
    return {
      products: rows.length,
      snapshots: [...s.snapshots.values()].reduce((n, x) => n + x.length, 0),
      claims: decided.length,
      misleading: decided.filter((r) => r.analysis!.verdict !== "genuine").length,
      lastCheckedAt: null,
    };
  },
  async analysesWithProducts() {
    return [...state().products.values()].map(withAnalysis);
  },
  async getProduct(id) {
    const s = state();
    const product = s.products.get(id);
    if (!product) return null;
    const matches = product.matchGroup
      ? [...s.products.values()].filter((p) => p.matchGroup === product.matchGroup && p.id !== id)
      : [];
    return { product, snapshots: s.snapshots.get(id)!, matches };
  },
  async findByExternal(store, externalId) {
    return [...state().products.values()].find((p) => p.store === store && p.externalId === externalId) ?? null;
  },
  async listWatches() {
    const s = state();
    return [...s.watches.values()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((w) => ({ ...w, product: withAnalysis(s.products.get(w.productId)!) }));
  },
  async getWatch(_u, productId) {
    return state().watches.get(productId) ?? null;
  },
  async listAlerts() {
    return [...state().alerts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async trackProduct(userId, scraped) {
    const s = state();
    const existing = await this.findByExternal(scraped.store, scraped.externalId);
    const id = existing?.id ?? `demo-${s.products.size + 1}`;
    const now = new Date().toISOString();
    s.products.set(id, {
      id,
      store: scraped.store,
      externalId: scraped.externalId,
      url: scraped.canonicalUrl,
      title: scraped.title,
      brand: scraped.brand,
      imageUrl: scraped.imageUrl,
      category: scraped.category,
      currentPrice: scraped.price,
      listPrice: scraped.listPrice,
      currency: scraped.currency,
      inStock: scraped.inStock,
      lastCheckedAt: now,
      createdAt: existing?.createdAt ?? now,
      matchGroup: null,
    });
    s.snapshots.set(id, [...(s.snapshots.get(id) ?? []), { price: scraped.price, listPrice: scraped.listPrice, inStock: scraped.inStock, capturedAt: now }]);
    if (!s.watches.has(id)) {
      s.watches.set(id, { id: `w-${id}`, userId, productId: id, targetPrice: null, notifyOnDrop: true, notifyOnFake: true, lastNotifiedPrice: null, createdAt: now });
    }
    return { productId: id };
  },
  async updateWatch(_u, productId, patch) {
    const w = state().watches.get(productId);
    if (w) Object.assign(w, Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)));
  },
  async untrack(_u, productId) {
    state().watches.delete(productId);
  },
};
