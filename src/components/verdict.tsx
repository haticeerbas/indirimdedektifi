import { formatPct, formatTL } from "@/lib/price";
import type { Verdict } from "@/lib/types";
import { VERDICT_LABELS } from "@/lib/types";

const STYLE: Record<Verdict, { fg: string; bg: string; icon: string }> = {
  fake: { fg: "text-fake", bg: "bg-fake-bg", icon: "✕" },
  inflated: { fg: "text-inflated", bg: "bg-inflated-bg", icon: "!" },
  genuine: { fg: "text-genuine", bg: "bg-genuine-bg", icon: "✓" },
  insufficient_data: { fg: "text-muted", bg: "bg-neutral-bg", icon: "…" },
  no_claim: { fg: "text-muted", bg: "bg-neutral-bg", icon: "–" },
};

/** Küçük karar rozeti: renk + simge + yazı (renk tek başına anlam taşımaz). */
export function VerdictBadge({ verdict, className = "" }: { verdict: Verdict; className?: string }) {
  const s = STYLE[verdict];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.82rem] font-semibold ${s.fg} ${s.bg} ${className}`}>
      <span aria-hidden="true" className="text-[0.75rem]">
        {s.icon}
      </span>
      {VERDICT_LABELS[verdict]}
    </span>
  );
}

/**
 * Büyük karar etiketi: mağazanın iddiası üstü çizilir, gerçek oran damga olarak basılır.
 * Sitenin imza öğesi; ana sayfada ve ürün sayfasında kullanılır.
 */
export function VerdictTag({
  verdict,
  claimedPct,
  realPct,
  listPrice,
  price,
  animate = false,
}: {
  verdict: Verdict;
  claimedPct: number | null;
  realPct: number | null;
  listPrice: number | null;
  price: number;
  animate?: boolean;
}) {
  const s = STYLE[verdict];
  const decided = verdict === "fake" || verdict === "inflated" || verdict === "genuine";
  const real = Math.max(0, realPct ?? 0);
  return (
    <div className="relative inline-block">
      <div className="price-tag pr-7 py-5 min-w-[17rem]">
        {claimedPct !== null ? (
          <>
            <p className="text-sm font-medium text-ink-2">
              Mağazanın iddiası{listPrice ? <span className="num"> · {formatTL(listPrice)} yerine</span> : null}
            </p>
            <p className="relative inline-block font-display font-extrabold leading-none text-[3.6rem] num">
              {formatPct(claimedPct)}
              {decided && verdict !== "genuine" ? (
                <span
                  aria-hidden="true"
                  className={`absolute left-[-4%] right-[-4%] top-[52%] h-[0.32rem] rounded bg-fake ${animate ? "strike-line" : ""}`}
                />
              ) : null}
            </p>
            <p className="font-display text-2xl font-bold num mt-1">{formatTL(price)}</p>
          </>
        ) : (
          <>
            <p className="text-sm font-medium text-ink-2">Güncel fiyat</p>
            <p className="font-display font-extrabold leading-none text-[3rem] num">{formatTL(price)}</p>
            <p className="text-sm mt-1 text-ink-2">Mağaza indirim iddia etmiyor</p>
          </>
        )}
      </div>
      {decided ? (
        <div
          className={`absolute -right-4 -bottom-7 rotate-[-8deg] rounded-lg border-[3px] border-current px-3 py-1.5 bg-surface shadow-sm ${s.fg} ${animate ? "stamp" : ""}`}
        >
          <p className="text-[0.72rem] font-semibold leading-tight">{VERDICT_LABELS[verdict]}</p>
          <p className="font-display text-[1.6rem] font-extrabold leading-none num">Gerçek: {formatPct(real)}</p>
        </div>
      ) : verdict === "insufficient_data" ? (
        <div className="absolute -right-3 -bottom-6 rotate-[-6deg] rounded-lg border-2 border-dashed border-muted px-3 py-1.5 bg-surface text-muted">
          <p className="text-sm font-semibold">Veri birikiyor</p>
        </div>
      ) : null}
    </div>
  );
}

/** İddia edilen ve gerçek indirimi aynı ölçekte gösteren ince çubuk. */
export function DiscountBar({ claimedPct, realPct }: { claimedPct: number | null; realPct: number | null }) {
  if (claimedPct === null) return null;
  const real = Math.max(0, realPct ?? 0);
  return (
    <div className="w-full" role="img" aria-label={`İddia ${formatPct(claimedPct)}, gerçek ${formatPct(real)}`}>
      <div className="relative h-2.5 rounded-full bg-line-soft overflow-hidden">
        <div className="absolute inset-y-0 left-0 bg-tag rounded-full" style={{ width: `${Math.min(100, claimedPct * 100)}%` }} />
        <div
          className="absolute inset-y-0 left-0 bg-ink rounded-full border-r-2 border-surface"
          style={{ width: `${Math.min(100, real * 100)}%` }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[0.8rem] text-muted num">
        <span>
          Gerçek <strong className="text-ink">{formatPct(real)}</strong>
        </span>
        <span>
          İddia <strong className="text-ink">{formatPct(claimedPct)}</strong>
        </span>
      </div>
    </div>
  );
}

/** Ürün görseli yoksa marka baş harfiyle sade bir yer tutucu. */
export function ProductThumb({ title, imageUrl, size = 56 }: { title: string; imageUrl: string | null; size?: number }) {
  if (imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imageUrl} alt="" width={size} height={size} className="rounded-lg object-contain bg-surface border border-line-soft shrink-0" style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden="true"
      className="rounded-lg bg-line-soft text-ink-2 font-display font-bold grid place-items-center shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {title.trim().charAt(0).toLocaleUpperCase("tr-TR")}
    </span>
  );
}
