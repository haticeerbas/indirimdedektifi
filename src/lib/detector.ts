import type { PriceSnapshot, Verdict } from "./types";

/**
 * SAHTE İNDİRİM TESPİT MOTORU
 *
 * Yasal dayanak: Ticari Reklam ve Haksız Ticari Uygulamalar Yönetmeliği, madde 14/3
 * (1 Temmuz 2026 tarihli ve 33297 sayılı Resmî Gazete'deki değişiklik, 1 Ağustos 2026'da
 * yürürlüğe girdi). İndirimden önceki fiyat, indirimin başlangıç tarihinden önceki son
 * 10 gün içinde uygulanan EN DÜŞÜK fiyattır. (2022–2026 arasında bu süre 30 gündü.)
 *
 * Motor şunu yapar:
 *  1. İndirimin ne zaman başladığını bulur (üstü çizili fiyatın aynı kaldığı ilk kayıt).
 *  2. O tarihten önceki son 10 günün en düşük fiyatını (yasal referans) hesaplar.
 *  3. Mağazanın iddia ettiği indirim oranını gerçek oranla karşılaştırır.
 *  4. "Önce bindirim sonra indirim" örüntüsünü ve hiç uygulanmamış liste fiyatını işaretler.
 */

export const DAY = 24 * 60 * 60 * 1000;
/** Yasal pencere (gün). 1 Ağustos 2026'dan önce 30 gündü; yönetmelik değişikliğiyle 10 gün oldu. */
export const LEGAL_WINDOW_DAYS = 10;
/** Karar vermek için indirimden önce en az bu kadar günlük veri gerekir. */
export const MIN_COVERAGE_DAYS = 7;
/** İddia ile gerçek arasındaki fark bu kadar puanı aşarsa "şişirilmiş" sayılır. */
export const INFLATION_GAP = 0.1;
/** Gerçek indirim bu oranın altındaysa "sahte" sayılır (kuruş yuvarlamalarını tolere eder). */
export const FAKE_TOLERANCE = 0.005;

export interface PriceHike {
  fromPrice: number;
  toPrice: number;
  at: string;
}

export interface DiscountAnalysis {
  verdict: Verdict;
  price: number;
  listPrice: number | null;
  /** Mağazanın iddia ettiği indirim (0-1) */
  claimedPct: number | null;
  /** İndirimden önceki son 10 günün en düşük fiyatı (yasal referans) */
  referencePrice: number | null;
  referenceAt: string | null;
  /** Yasal referansa göre gerçek indirim (negatifse fiyat aslında yüksek) */
  realPct: number | null;
  discountStartedAt: string | null;
  /** İndirimden önce kaç günlük veri var */
  coverageDays: number;
  dataPoints: number;
  /** Üstü çizili fiyat yasal pencerede (son 10 gün) hiç uygulanmadıysa true */
  listPriceNeverCharged: boolean | null;
  /** İndirimden kısa süre önce yapılan zam */
  priceHike: PriceHike | null;
  /** İnsan tarafından okunabilir gerekçe (yapay zekâ yoksa doğrudan gösterilir) */
  summary: string;
}

function sorted(snapshots: PriceSnapshot[]): PriceSnapshot[] {
  return [...snapshots].sort((a, b) => Date.parse(a.capturedAt) - Date.parse(b.capturedAt));
}

const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= Math.max(a, b) * tol;

export function analyzeDiscount(snapshots: PriceSnapshot[]): DiscountAnalysis {
  if (snapshots.length === 0) throw new Error("Analiz için en az bir fiyat kaydı gerekir.");
  const s = sorted(snapshots);
  const current = s[s.length - 1];
  const { price, listPrice } = current;
  const claimedPct = listPrice && listPrice > price ? (listPrice - price) / listPrice : null;

  // 1) İndirim başlangıcı: aynı üstü çizili fiyatın kesintisiz göründüğü ilk kayıt
  let startIdx = s.length - 1;
  if (claimedPct !== null) {
    while (startIdx > 0) {
      const prev = s[startIdx - 1];
      if (prev.listPrice !== null && prev.listPrice > prev.price && near(prev.listPrice, listPrice!)) startIdx--;
      else break;
    }
  }
  const startTime = Date.parse(s[startIdx].capturedAt);
  const windowStart = startTime - LEGAL_WINDOW_DAYS * DAY;

  // 2) Yasal pencere: [başlangıç - 10 gün, başlangıç). Pencere başlamadan önceki son
  //    kayıt da pencerenin ilk anında geçerli olan fiyattır, o yüzden dahil edilir.
  const before = s.slice(0, startIdx);
  const inWindow = before.filter((x) => Date.parse(x.capturedAt) >= windowStart);
  const carry = [...before].reverse().find((x) => Date.parse(x.capturedAt) < windowStart);
  const window = carry ? [carry, ...inWindow] : inWindow;

  const earliest = Date.parse(s[0].capturedAt);
  const coverageDays = Math.min(LEGAL_WINDOW_DAYS, Math.max(0, (startTime - earliest) / DAY));

  let referencePrice: number | null = null;
  let referenceAt: string | null = null;
  for (const x of window) {
    if (referencePrice === null || x.price < referencePrice) {
      referencePrice = x.price;
      referenceAt = x.capturedAt;
    }
  }
  const realPct = referencePrice ? (referencePrice - price) / referencePrice : null;

  // 3) Ek kanıtlar
  let listPriceNeverCharged: boolean | null = null;
  let priceHike: PriceHike | null = null;
  if (claimedPct !== null && window.length > 0) {
    listPriceNeverCharged = !window.some((x) => x.price >= listPrice! * 0.98);
    // Referans (dip) noktasından sonra, indirimden önce belirgin bir zam var mı?
    const refTime = referenceAt ? Date.parse(referenceAt) : 0;
    const afterDip = window.filter((x) => Date.parse(x.capturedAt) > refTime);
    const peak = afterDip.reduce<PriceSnapshot | null>((m, x) => (!m || x.price > m.price ? x : m), null);
    if (peak && referencePrice && peak.price >= referencePrice * 1.15) {
      priceHike = { fromPrice: referencePrice, toPrice: peak.price, at: peak.capturedAt };
    }
  }

  // 4) Karar
  let verdict: Verdict;
  if (claimedPct === null) verdict = "no_claim";
  else if (window.length === 0 || coverageDays < MIN_COVERAGE_DAYS) verdict = "insufficient_data";
  else if (realPct! <= FAKE_TOLERANCE) verdict = "fake";
  else if (claimedPct - realPct! >= INFLATION_GAP || realPct! < claimedPct * 0.5) verdict = "inflated";
  else verdict = "genuine";

  const base: Omit<DiscountAnalysis, "summary"> = {
    verdict,
    price,
    listPrice: claimedPct === null ? null : listPrice,
    claimedPct,
    referencePrice,
    referenceAt,
    realPct,
    discountStartedAt: claimedPct === null ? null : s[startIdx].capturedAt,
    coverageDays: Math.round(coverageDays * 10) / 10,
    dataPoints: s.length,
    listPriceNeverCharged,
    priceHike,
  };
  return { ...base, summary: summarize(base) };
}

const pct = (x: number) => `%${Math.round(x * 100)}`;
const tl = (x: number) =>
  `${x.toLocaleString("tr-TR", Number.isInteger(x) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
const date = (iso: string) => new Date(iso).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long" });

export function summarize(a: Omit<DiscountAnalysis, "summary">): string {
  switch (a.verdict) {
    case "no_claim":
      return a.referencePrice
        ? `Mağaza şu an indirim iddia etmiyor. Son 10 günün en düşük fiyatı ${tl(a.referencePrice)}.`
        : "Mağaza şu an indirim iddia etmiyor.";
    case "insufficient_data":
      return `Mağaza ${pct(a.claimedPct!)} indirim iddia ediyor, ancak indirimden önce yalnızca ${a.coverageDays} günlük fiyat kaydımız var. Kesin karar için en az ${MIN_COVERAGE_DAYS} gün gerekiyor.`;
    case "fake": {
      const parts = [
        `Mağaza ${pct(a.claimedPct!)} indirim iddia ediyor, ama ürün ${date(a.referenceAt!)} tarihinde ${tl(a.referencePrice!)} idi.`,
        a.realPct! < -FAKE_TOLERANCE
          ? `Bugünkü fiyat yasal referansın ${pct(-a.realPct!)} üzerinde; ortada indirim yok.`
          : "Yasal referansa göre ortada indirim yok.",
      ];
      if (a.priceHike) parts.push(`İndirimden önce fiyat ${tl(a.priceHike.toPrice)}'ye çıkarılmış (önce bindirim, sonra indirim).`);
      return parts.join(" ");
    }
    case "inflated":
      return `Mağaza ${pct(a.claimedPct!)} indirim iddia ediyor; son 10 günün en düşük fiyatına (${tl(a.referencePrice!)}) göre gerçek indirim ${pct(a.realPct!)}.${a.listPriceNeverCharged ? " Üstü çizili fiyat son 10 günde hiç uygulanmamış." : ""}`;
    case "genuine":
      return `İndirim gerçek görünüyor: son 10 günün en düşük fiyatı ${tl(a.referencePrice!)}, bugünkü fiyat ${tl(a.price)} (gerçek indirim ${pct(a.realPct!)}).`;
  }
}
