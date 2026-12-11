import type { PriceSnapshot, Product, ScrapedProduct, Store, Verdict, Watch } from "../types";

export interface AnalysisRow {
  productId: string;
  verdict: Verdict;
  claimedPct: number | null;
  realPct: number | null;
  referencePrice: number | null;
  priceHike: boolean;
  summary: string;
  updatedAt: string;
}

export interface ProductWithAnalysis extends Product {
  analysis: AnalysisRow | null;
}

export interface WatchWithProduct extends Watch {
  product: ProductWithAnalysis;
}

export interface ProductDetail {
  product: Product;
  snapshots: PriceSnapshot[];
  /** Diğer mağazalardaki aynı ürün */
  matches: Product[];
}

export interface StoreIndex {
  store: Store;
  /** Karar verilebilen indirim iddiası sayısı */
  claims: number;
  fake: number;
  inflated: number;
  genuine: number;
  /** Mağazanın ortalama iddia ettiği indirim */
  avgClaimed: number;
  /** Yasal referansa göre ortalama gerçek indirim */
  avgReal: number;
}

export interface CategoryIndex {
  category: string;
  claims: number;
  misleading: number;
}

export interface SiteStats {
  products: number;
  snapshots: number;
  claims: number;
  misleading: number;
  /** En son fiyat kontrolünün zamanı (toplayıcının çalıştığını gösterir). */
  lastCheckedAt: string | null;
}

export interface AlertRow {
  id: string;
  kind: "price_drop" | "target_hit" | "fake_discount" | "out_of_stock" | "back_in_stock" | "unavailable";
  message: string;
  /** E-postanın durumu: sent (gönderildi), failed (gönderilemedi), skipped (gönderilmedi). */
  emailStatus?: string | null;
  createdAt: string;
  productId: string;
  productTitle: string;
}

export interface WatchPatch {
  targetPrice?: number | null;
  notifyOnDrop?: boolean;
  notifyOnFake?: boolean;
}

/** Hem Supabase hem demo veri kaynağının uyguladığı arayüz. */
export interface Repo {
  stats(): Promise<SiteStats>;
  analysesWithProducts(): Promise<ProductWithAnalysis[]>;
  getProduct(id: string): Promise<ProductDetail | null>;
  findByExternal(store: Store, externalId: string): Promise<Product | null>;
  listWatches(userId: string): Promise<WatchWithProduct[]>;
  getWatch(userId: string, productId: string): Promise<Watch | null>;
  listAlerts(userId: string, limit?: number): Promise<AlertRow[]>;
  /** Ürünü kaydeder (yoksa), ilk fiyatı yazar, analiz eder ve kullanıcıya takip oluşturur. */
  trackProduct(userId: string, scraped: ScrapedProduct): Promise<{ productId: string }>;
  updateWatch(userId: string, productId: string, patch: WatchPatch): Promise<void>;
  untrack(userId: string, productId: string): Promise<void>;
}
