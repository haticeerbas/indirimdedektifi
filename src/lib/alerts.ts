import type { AlertKind } from "./email";
import type { Verdict } from "./types";

export interface AlertInput {
  price: number;
  previousPrice: number | null;
  verdict: Verdict;
  /** Şu anki stok durumu ve bir önceki kayıttaki stok durumu (ilk kayıtta null). */
  inStock?: boolean;
  previousInStock?: boolean | null;
  watch: {
    targetPrice: number | null;
    notifyOnDrop: boolean;
    notifyOnFake: boolean;
    lastNotifiedPrice: number | null;
    lastNotifiedVerdict: string | null;
  };
}

/** Fiyat düşüşü olarak sayılması için en az bu oranda düşüş gerekir (kuruşluk oynamalar bildirim üretmez). */
export const MIN_DROP = 0.03;

/**
 * Bir takip için hangi bildirimlerin gönderileceğine karar verir.
 * Saf fonksiyondur: veritabanına dokunmaz, bu yüzden kolayca test edilir.
 */
export function decideAlerts({ price, previousPrice, verdict, inStock, previousInStock, watch }: AlertInput): AlertKind[] {
  const out: AlertKind[] = [];

  // Stok değişimleri: yalnızca durum değiştiği anda bir kez bildirilir.
  if (previousInStock === true && inStock === false) return ["out_of_stock"];
  if (previousInStock === false && inStock === true) out.push("back_in_stock");
  const alreadyAt = watch.lastNotifiedPrice !== null && Math.abs(watch.lastNotifiedPrice - price) < 0.01;

  if (watch.targetPrice !== null && price <= watch.targetPrice && !alreadyAt) {
    out.push("target_hit");
  } else if (
    watch.notifyOnDrop &&
    previousPrice !== null &&
    price <= previousPrice * (1 - MIN_DROP) &&
    !alreadyAt &&
    (watch.lastNotifiedPrice === null || price < watch.lastNotifiedPrice)
  ) {
    out.push("price_drop");
  }

  if (watch.notifyOnFake && (verdict === "fake" || verdict === "inflated") && watch.lastNotifiedVerdict !== verdict) {
    out.push("fake_discount");
  }
  return out;
}
