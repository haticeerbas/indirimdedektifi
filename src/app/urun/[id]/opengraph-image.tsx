import { ImageResponse } from "next/og";
import { analyzeDiscount } from "@/lib/detector";
import { F, OG, OgFooter, ogFonts } from "@/lib/og";
import { formatPct, formatTL } from "@/lib/price";
import { repo } from "@/lib/repo";
import { STORE_LABELS, VERDICT_LABELS } from "@/lib/types";

/**
 * Ürün bağlantısı WhatsApp, X, LinkedIn vb. yerlerde paylaşıldığında görünen kart:
 * mağazanın iddiası üstü çizili, gerçek oran damga olarak.
 */
export const alt = "İndirim Dedektifi karar kartı";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [detail, fonts] = await Promise.all([repo.getProduct(id), ogFonts()]);

  if (!detail) {
    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, background: OG.paper }}>
          <div style={{ fontFamily: F.display, fontSize: 88, color: OG.ink }}>Bu indirim gerçek mi?</div>
          <OgFooter />
        </div>
      ),
      { ...size, fonts },
    );
  }

  const { product, snapshots } = detail;
  const a = analyzeDiscount(snapshots);
  const decided = a.verdict === "fake" || a.verdict === "inflated" || a.verdict === "genuine";
  const color = a.verdict === "fake" ? OG.fake : a.verdict === "inflated" ? OG.inflated : a.verdict === "genuine" ? OG.genuine : OG.ink;
  const title = product.title.length > 70 ? product.title.slice(0, 67) + "…" : product.title;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 64px", background: OG.paper, color: OG.ink }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontFamily: F.body, fontSize: 26, color: OG.muted }}>{STORE_LABELS[product.store]}</div>
          <div style={{ fontFamily: F.body, fontWeight: 600, fontSize: 40, lineHeight: 1.2, maxWidth: 1060 }}>{title}</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", background: OG.tag, borderRadius: "14px 30px 30px 14px", padding: "26px 44px 26px 50px" }}>
            <div style={{ fontFamily: F.body, fontSize: 24, color: "#3A4560" }}>{a.claimedPct !== null ? "Mağazanın iddiası" : "Güncel fiyat"}</div>
            <div style={{ display: "flex", position: "relative", fontFamily: F.display, fontSize: a.claimedPct !== null ? 132 : 96, lineHeight: 1 }}>
              {a.claimedPct !== null ? formatPct(a.claimedPct) : formatTL(a.price)}
              {decided && a.verdict !== "genuine" ? (
                <div style={{ position: "absolute", left: -10, right: -10, top: 66, height: 12, borderRadius: 6, background: OG.fake }} />
              ) : null}
            </div>
            {a.claimedPct !== null ? <div style={{ fontFamily: F.display, fontSize: 40, marginTop: 6 }}>{formatTL(a.price)}</div> : null}
          </div>

          <div style={{ display: "flex", flexDirection: "column", border: `6px solid ${color}`, borderRadius: 18, padding: "18px 30px", background: "#FBFCFD", color, transform: "rotate(-6deg)" }}>
            <div style={{ fontFamily: F.body, fontWeight: 600, fontSize: 28 }}>{VERDICT_LABELS[a.verdict]}</div>
            {decided ? (
              <div style={{ fontFamily: F.display, fontSize: 76, lineHeight: 1.05 }}>{`Gerçek: ${formatPct(Math.max(0, a.realPct ?? 0))}`}</div>
            ) : (
              <div style={{ fontFamily: F.body, fontSize: 28, color: OG.ink, maxWidth: 420 }}>Karar için 7 günlük fiyat kaydı gerekiyor</div>
            )}
          </div>
        </div>

        <OgFooter />
      </div>
    ),
    { ...size, fonts },
  );
}
