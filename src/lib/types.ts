// Projede ortak kullanılan veri tipleri.

export type Store = "trendyol" | "amazon";

export const STORE_LABELS: Record<Store, string> = {
  trendyol: "Trendyol",
  amazon: "Amazon.com.tr",
};

/** Bir ürün sayfasından okunan anlık bilgi. */
export interface ScrapedProduct {
  store: Store;
  externalId: string;
  canonicalUrl: string;
  title: string;
  brand: string | null;
  imageUrl: string | null;
  category: string | null;
  /** Satış fiyatı (TL). */
  price: number;
  /** Mağazanın gösterdiği üstü çizili "indirimden önceki" fiyat. Yoksa null. */
  listPrice: number | null;
  currency: string;
  inStock: boolean;
}

export interface Product {
  id: string;
  store: Store;
  externalId: string;
  url: string;
  title: string;
  brand: string | null;
  imageUrl: string | null;
  category: string | null;
  currentPrice: number;
  listPrice: number | null;
  currency: string;
  inStock: boolean;
  lastCheckedAt: string;
  createdAt: string;
  matchGroup: string | null;
  isDemo?: boolean;
}

export interface PriceSnapshot {
  price: number;
  listPrice: number | null;
  inStock: boolean;
  capturedAt: string; // ISO
}

export interface Watch {
  id: string;
  userId: string;
  productId: string;
  targetPrice: number | null;
  notifyOnDrop: boolean;
  notifyOnFake: boolean;
  lastNotifiedPrice: number | null;
  createdAt: string;
}

export type Verdict =
  | "no_claim" // mağaza indirim iddia etmiyor
  | "insufficient_data" // karar için yeterli fiyat geçmişi yok
  | "genuine" // iddia edilen indirim gerçek
  | "inflated" // indirim var ama iddia edilenden belirgin şekilde düşük
  | "fake"; // son 30 günün en düşük fiyatına göre indirim yok

export const VERDICT_LABELS: Record<Verdict, string> = {
  no_claim: "İndirim iddiası yok",
  insufficient_data: "Veri birikiyor",
  genuine: "Gerçek indirim",
  inflated: "Şişirilmiş indirim",
  fake: "Sahte indirim",
};
