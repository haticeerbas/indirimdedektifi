import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Paylaşım görselleri için yazı tipleri (Türkçe karakterler için latin-ext dahil). */
export async function ogFonts() {
  const f = (name: string) => readFile(join(process.cwd(), "assets/fonts", name));
  const [b, be, p4, p4e, p6, p6e] = await Promise.all([
    f("bricolage-grotesque-latin-800-normal.woff"),
    f("bricolage-grotesque-latin-ext-800-normal.woff"),
    f("ibm-plex-sans-latin-400-normal.woff"),
    f("ibm-plex-sans-latin-ext-400-normal.woff"),
    f("ibm-plex-sans-latin-600-normal.woff"),
    f("ibm-plex-sans-latin-ext-600-normal.woff"),
  ]);
  return [
    { name: "Bricolage", data: b, weight: 800 as const, style: "normal" as const },
    { name: "BricolageExt", data: be, weight: 800 as const, style: "normal" as const },
    { name: "Plex", data: p4, weight: 400 as const, style: "normal" as const },
    { name: "PlexExt", data: p4e, weight: 400 as const, style: "normal" as const },
    { name: "Plex", data: p6, weight: 600 as const, style: "normal" as const },
    { name: "PlexExt", data: p6e, weight: 600 as const, style: "normal" as const },
  ];
}

/** Latin ve Türkçe karakter (latin-ext) dosyaları ayrı adlarla yüklenir; harf bulunmazsa sıradakine geçilir. */
export const F = { display: "Bricolage, BricolageExt", body: "Plex, PlexExt" };

export const OG = {
  ink: "#14213D",
  paper: "#F3F5F8",
  tag: "#FFC93C",
  fake: "#B42318",
  inflated: "#A35F00",
  genuine: "#1E6B43",
  muted: "#5B6478",
};

/** Görselin alt şeridi: site adı ve adresi. */
export function OgFooter() {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: F.body, fontSize: 26, color: OG.muted }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 30, height: 30, borderRadius: 15, background: OG.tag, border: `4px solid ${OG.ink}` }} />
        <span style={{ fontFamily: F.display, fontSize: 30, color: OG.ink }}>İndirim Dedektifi</span>
      </div>
      <span>indirimdedektifi.vercel.app</span>
    </div>
  );
}
