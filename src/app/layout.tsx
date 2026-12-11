import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { DemoBanner } from "@/components/demo-banner";
// Yazı tipleri npm paketlerinden kendi sunucumuzda barındırılır (Google'a istek atılmaz, KVKK dostu).
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import { env } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: "İndirim Dedektifi — Bu indirim gerçek mi?", template: "%s · İndirim Dedektifi" },
  description:
    "Trendyol, Amazon.com.tr, Hepsiburada ve n11 ürünlerinin fiyatını takip eder, ilan edilen indirimi indirimden önceki son 10 günün en düşük fiyatıyla karşılaştırır ve sahte indirimleri yakalar.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <body className="min-h-dvh flex flex-col overflow-x-clip">
        <DemoBanner />
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
