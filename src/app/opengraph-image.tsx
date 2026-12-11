import { ImageResponse } from "next/og";
import { F, OG, ogFonts } from "@/lib/og";

export const alt = "İndirim Dedektifi — Bu indirim gerçek mi?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const fonts = await ogFonts();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px", background: OG.ink, color: OG.paper }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontFamily: F.display, fontSize: 104, lineHeight: 1 }}>Bu indirim gerçek mi?</div>
          <div style={{ fontFamily: F.body, fontSize: 34, color: "#C9D2E3", maxWidth: 980, lineHeight: 1.35 }}>
            İlan edilen indirimi, indirimden önceki son 10 günün en düşük fiyatıyla karşılaştırıyoruz.
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
          <div style={{ display: "flex", background: OG.tag, color: OG.ink, borderRadius: "12px 26px 26px 12px", padding: "16px 34px", fontFamily: F.display, fontSize: 72, position: "relative" }}>
            %50
            <div style={{ position: "absolute", left: 22, right: 22, top: 50, height: 10, borderRadius: 5, background: OG.fake }} />
          </div>
          <div style={{ display: "flex", border: `5px solid ${OG.tag}`, borderRadius: 14, padding: "10px 24px", fontFamily: F.display, fontSize: 56, color: OG.tag, transform: "rotate(-6deg)" }}>
            Gerçek: %3
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: F.body, fontSize: 26, color: "#C9D2E3" }}>
          <span>Trendyol · Amazon.com.tr · Hepsiburada · n11</span>
          <span>indirimdedektifi.vercel.app</span>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
