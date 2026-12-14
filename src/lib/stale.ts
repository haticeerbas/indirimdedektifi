import { EXTENSION_STORES, type Store } from "./types";

/**
 * ESKİ VERİ UYARISI
 *
 * Amazon, Hepsiburada ve n11'de fiyatı sunucu değil, eklenti toplar: ürün sayfası ancak
 * biri onu eklenti açıkken açtığında güncellenir. Bu mağazalar kaldırılan bir ürünün
 * adresini kategori sayfasına yönlendirdiği için eklenti "ürün yok" durumunu göremez.
 * Bu yüzden bir üründen uzun süre fiyat gelmemesi tek başına bir uyarı işaretidir.
 */

/** Eklentiyle toplanan bir üründen bu kadar gün fiyat gelmezse veri eski sayılır. */
export const STALE_AFTER_DAYS = 3;

const DAY_MS = 86_400_000;

/** Veri eskiyse kaç gündür fiyat gelmediğini, değilse (ya da sunucu mağazasıysa) null döndürür. */
export function staleDays(store: Store, lastCheckedAt: string | null | undefined, now = Date.now()): number | null {
  if (!EXTENSION_STORES.includes(store) || !lastCheckedAt) return null;
  const t = Date.parse(lastCheckedAt);
  if (!Number.isFinite(t)) return null;
  const days = Math.floor((now - t) / DAY_MS);
  return days >= STALE_AFTER_DAYS ? days : null;
}

/** Ürün sayfasında, panelde ve e-postada gösterilen açıklama. */
export function staleNotice(days: number): string {
  return `Bu üründen ${days} gündür fiyat gelmedi. Ürün mağazadan kaldırılmış ya da tükenmiş olabilir; ürün sayfasını eklenti açıkken açarak güncelleyebilirsiniz.`;
}
