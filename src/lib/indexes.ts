import type { CategoryIndex, ProductWithAnalysis, StoreIndex } from "./repo/types";
import type { Store } from "./types";

/** Karar verilebilmiş (gerçek/şişirilmiş/sahte) indirim iddiaları */
const DECIDED = new Set(["genuine", "inflated", "fake"]);

/** SAHTE İNDİRİM ENDEKSİ: mağaza bazında yanıltıcı indirim oranları */
export function storeIndex(rows: ProductWithAnalysis[]): StoreIndex[] {
  const stores: Store[] = ["trendyol", "amazon"];
  return stores.map((store) => {
    const decided = rows.filter((r) => r.store === store && r.analysis && DECIDED.has(r.analysis.verdict));
    const count = (v: string) => decided.filter((r) => r.analysis!.verdict === v).length;
    const avg = (f: (r: ProductWithAnalysis) => number | null) => {
      const xs = decided.map(f).filter((x): x is number => x !== null);
      return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
    };
    return {
      store,
      claims: decided.length,
      fake: count("fake"),
      inflated: count("inflated"),
      genuine: count("genuine"),
      avgClaimed: avg((r) => r.analysis!.claimedPct),
      avgReal: avg((r) => Math.max(0, r.analysis!.realPct ?? 0)),
    };
  });
}

export function categoryIndex(rows: ProductWithAnalysis[]): CategoryIndex[] {
  const map = new Map<string, CategoryIndex>();
  for (const r of rows) {
    if (!r.analysis || !DECIDED.has(r.analysis.verdict)) continue;
    const key = r.category ?? "Diğer";
    const c = map.get(key) ?? { category: key, claims: 0, misleading: 0 };
    c.claims++;
    if (r.analysis.verdict !== "genuine") c.misleading++;
    map.set(key, c);
  }
  return [...map.values()].sort((a, b) => b.misleading / b.claims - a.misleading / a.claims || b.claims - a.claims);
}

/** Son yakalanan yanıltıcı indirimler (en büyük fark önce) */
export function latestCatches(rows: ProductWithAnalysis[], limit = 6): ProductWithAnalysis[] {
  return rows
    .filter((r) => r.analysis && (r.analysis.verdict === "fake" || r.analysis.verdict === "inflated"))
    .sort((a, b) => gap(b) - gap(a))
    .slice(0, limit);
}

const gap = (r: ProductWithAnalysis) => (r.analysis!.claimedPct ?? 0) - Math.max(0, r.analysis!.realPct ?? 0);
