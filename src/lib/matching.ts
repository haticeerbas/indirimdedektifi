/**
 * MAĞAZALAR ARASI ÜRÜN EŞLEŞTİRME
 * 1. Aday bulma: normalize edilmiş başlık kelimeleri üzerinde Jaccard benzerliği (hızlı, ücretsiz).
 * 2. Doğrulama: yapay zekâ varsa en iyi aday ona sorulur; yoksa daha yüksek eşik uygulanır.
 */

const STOP = new Set(["ve", "ile", "için", "the", "for", "with", "renk", "adet", "yeni", "orijinal", "uyumlu", "-"]);

export function tokens(title: string): Set<string> {
  return new Set(
    title
      .toLocaleLowerCase("tr-TR")
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/ı/g, "i")
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 1 && !STOP.has(t)),
  );
}

export function similarity(a: string, b: string): number {
  const A = tokens(a);
  const B = tokens(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

export const CANDIDATE_THRESHOLD = 0.4;
export const NO_AI_THRESHOLD = 0.65;

export function bestCandidate<T extends { title: string }>(title: string, pool: T[]): { item: T; score: number } | null {
  let best: { item: T; score: number } | null = null;
  for (const item of pool) {
    const score = similarity(title, item.title);
    if (score >= CANDIDATE_THRESHOLD && (!best || score > best.score)) best = { item, score };
  }
  return best;
}
