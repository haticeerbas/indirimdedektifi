import { DAY } from "./detector";
import { formatTL } from "./price";
import type { PriceSnapshot, Store, Verdict } from "./types";

/**
 * "ŞİMDİ AL MI, BEKLE Mİ?" MODELİ
 *
 * Açıklanabilir, puan tabanlı bir istatistik modeli. Her sinyal artı (al) ya da
 * eksi (bekle) puan üretir ve gerekçesiyle birlikte kullanıcıya gösterilir:
 *  - Fiyatın son 90 gün içindeki yüzdelik konumu
 *  - Son 14 günün eğilimi (doğrusal regresyon eğimi)
 *  - Yaklaşan büyük kampanya dönemi
 *  - Sahte/şişirilmiş indirim kararı
 */

export type Action = "al" | "bekle" | "notr";

export interface Campaign {
  name: string;
  start: Date;
  stores?: Store[];
}

export interface Forecast {
  action: Action;
  confidence: number; // 0-1
  score: number;
  reasons: string[];
  stats: {
    min90: number;
    max90: number;
    median90: number;
    percentile: number; // 0 = en ucuz, 1 = en pahalı
    weeklyTrend: number | null; // haftalık % değişim
    nextCampaign: { name: string; daysUntil: number } | null;
  };
}

/** Türkiye'deki büyük e-ticaret kampanya dönemleri (yaklaşık başlangıçlar). */
export function campaignsAround(now: Date): Campaign[] {
  const out: Campaign[] = [];
  for (const y of [now.getFullYear(), now.getFullYear() + 1]) {
    out.push({ name: "Sevgililer Günü", start: new Date(y, 1, 7) });
    out.push({ name: "Anneler Günü", start: addDays(nthWeekday(y, 4, 0, 2), -7) });
    out.push({ name: "Prime Day", start: new Date(y, 6, 8), stores: ["amazon"] });
    out.push({ name: "Okula Dönüş", start: new Date(y, 7, 20) });
    out.push({ name: "11.11", start: new Date(y, 10, 9) });
    out.push({ name: "Efsane Cuma / Black Friday", start: addDays(lastWeekday(y, 10, 5), -4) });
    out.push({ name: "Yılbaşı", start: new Date(y, 11, 15) });
    out.push({ name: "Ocak indirimleri", start: new Date(y, 0, 2) });
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}

function addDays(d: Date, n: number) {
  return new Date(d.getTime() + n * DAY);
}
/** month (0-11) ayının n'inci `weekday` günü (0 = pazar) */
function nthWeekday(y: number, month: number, weekday: number, n: number) {
  const d = new Date(y, month, 1);
  const diff = (weekday - d.getDay() + 7) % 7;
  return new Date(y, month, 1 + diff + (n - 1) * 7);
}
function lastWeekday(y: number, month: number, weekday: number) {
  const d = new Date(y, month + 1, 0);
  const diff = (d.getDay() - weekday + 7) % 7;
  return new Date(y, month, d.getDate() - diff);
}

function median(xs: number[]) {
  const a = [...xs].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

/** En küçük kareler eğimi (TL/gün) */
function slope(points: { t: number; y: number }[]): number | null {
  if (points.length < 3) return null;
  const n = points.length;
  const mt = points.reduce((s, p) => s + p.t, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of points) {
    num += (p.t - mt) * (p.y - my);
    den += (p.t - mt) ** 2;
  }
  return den === 0 ? null : num / den;
}

export function forecast(
  snapshots: PriceSnapshot[],
  opts: { store: Store; verdict?: Verdict; now?: Date } = { store: "trendyol" },
): Forecast {
  const now = opts.now ?? new Date();
  const s = [...snapshots].sort((a, b) => Date.parse(a.capturedAt) - Date.parse(b.capturedAt));
  const current = s[s.length - 1].price;
  const last90 = s.filter((x) => Date.parse(x.capturedAt) >= now.getTime() - 90 * DAY);
  const prices = (last90.length ? last90 : s).map((x) => x.price);
  const min90 = Math.min(...prices);
  const max90 = Math.max(...prices);
  const median90 = median(prices);
  const percentile = max90 === min90 ? 0.5 : (current - min90) / (max90 - min90);

  const recent = s
    .filter((x) => Date.parse(x.capturedAt) >= now.getTime() - 14 * DAY)
    .map((x) => ({ t: Date.parse(x.capturedAt) / DAY, y: x.price }));
  const sl = slope(recent);
  const weeklyTrend = sl === null ? null : (sl * 7) / current;
  // Eğilimin ölçüldüğü gerçek süre: en fazla 14 gün, ama elde daha az kayıt varsa o kadar
  const trendDays = recent.length > 1 ? recent[recent.length - 1].t - recent[0].t : 0;

  const upcoming = campaignsAround(now).find(
    (c) => c.start.getTime() > now.getTime() && (!c.stores || c.stores.includes(opts.store)),
  );
  const daysUntil = upcoming ? Math.ceil((upcoming.start.getTime() - now.getTime()) / DAY) : null;

  const reasons: string[] = [];
  let score = 0;
  const spanDays = (Date.parse(s[s.length - 1].capturedAt) - Date.parse(s[0].capturedAt)) / DAY;

  if (percentile <= 0.15) {
    score += 2;
    reasons.push("Fiyat, kayıtlı geçmişin en ucuz bölgesinde.");
  } else if (percentile >= 0.6) {
    score -= 2;
    reasons.push(`Fiyat, kayıtlı geçmişin pahalı tarafında (en düşük ${formatTL(min90)} görüldü).`);
  } else if (current < median90) {
    score += 1;
    reasons.push("Fiyat, geçmiş ortalamanın (medyan) altında.");
  }

  if (weeklyTrend !== null) {
    if (weeklyTrend <= -0.01 && percentile > 0.15) {
      score -= 1;
      reasons.push(`Fiyat ${trendPeriod(trendDays)} düşüyor (haftada yaklaşık %${Math.abs(Math.round(weeklyTrend * 100))}).`);
    } else if (weeklyTrend >= 0.01) {
      score += 1;
      reasons.push(`Fiyat ${trendPeriod(trendDays)} yükseliyor (haftada yaklaşık %${Math.round(weeklyTrend * 100)}).`);
    }
  }

  if (upcoming && daysUntil !== null && daysUntil <= 21 && percentile > 0.15) {
    score -= 1;
    reasons.push(`${upcoming.name} kampanyasına ${daysUntil} gün var; fiyatlar genelde bu dönemde düşer.`);
  }

  if (opts.verdict === "fake" || opts.verdict === "inflated") {
    score -= 1;
    reasons.push("Gösterilen indirim yanıltıcı; aciliyet hissine kapılmayın.");
  }

  let action: Action = score >= 2 ? "al" : score <= -2 ? "bekle" : "notr";
  let confidence = Math.min(1, Math.abs(score) / 4 + 0.2);
  if (s.length < 5 || spanDays < 7) {
    action = "notr";
    confidence = 0.15;
    reasons.unshift("Henüz yeterli fiyat geçmişi yok; tahmin, veri biriktikçe güçlenecek.");
  } else {
    confidence *= Math.min(1, spanDays / 30);
  }

  return {
    action,
    confidence: Math.round(confidence * 100) / 100,
    score,
    reasons,
    stats: {
      min90,
      max90,
      median90,
      percentile: Math.round(percentile * 100) / 100,
      weeklyTrend: weeklyTrend === null ? null : Math.round(weeklyTrend * 1000) / 1000,
      nextCampaign: upcoming && daysUntil !== null ? { name: upcoming.name, daysUntil } : null,
    },
  };
}

/** Eğilim cümlesindeki süre: 13 günden uzunsa "son iki haftadır", değilse "son N gündür". */
export function trendPeriod(days: number): string {
  if (days >= 13) return "son iki haftadır";
  return `son ${Math.max(1, Math.round(days))} gündür`;
}
