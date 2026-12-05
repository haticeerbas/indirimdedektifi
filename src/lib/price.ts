/**
 * Türkçe ve uluslararası fiyat metinlerini sayıya çevirir.
 * Örnekler: "1.299,99 TL" -> 1299.99, "₺849" -> 849, "1299.90" -> 1299.9
 */
export function parsePrice(input: unknown): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") return Number.isFinite(input) && input > 0 ? round2(input) : null;
  let s = String(input).replace(/\s| /g, "").replace(/TL|TRY|₺/gi, "");
  s = s.replace(/[^\d.,]/g, "");
  if (!s) return null;

  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > -1 && lastDot > -1) {
    // İki ayraç da var: sondaki ondalık ayraçtır.
    if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (lastComma > -1) {
    // Sadece virgül: Türkçe ondalık (1299,99) ya da binlik (1,299)
    const decimals = s.length - lastComma - 1;
    s = decimals === 3 && s.split(",").length === 2 && !s.startsWith("0") ? s.replace(",", "") : s.replace(/,/g, ".");
  } else if (lastDot > -1) {
    // Sadece nokta: "1.299" Türkçe binliktir, "1299.90" ondalıktır.
    const parts = s.split(".");
    const decimals = parts[parts.length - 1].length;
    if (parts.length > 2 || decimals === 3) s = s.replace(/\./g, "");
  }
  const n = Number.parseFloat(s);
  return Number.isFinite(n) && n > 0 ? round2(n) : null;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

const tl = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const tl0 = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });
export function formatTL(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return Number.isInteger(n) ? tl0.format(n) : tl.format(n);
}

export function formatPct(ratio: number | null | undefined, digits = 0): string {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return "—";
  return `%${(ratio * 100).toLocaleString("tr-TR", { maximumFractionDigits: digits, minimumFractionDigits: 0 })}`;
}
