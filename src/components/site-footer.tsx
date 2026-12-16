import Link from "next/link";
import { TEAM } from "@/content/team";

export function SiteFooter() {
  return (
    <footer className="border-t border-line mt-24">
      <div className="mx-auto max-w-6xl px-5 py-10 grid gap-6 sm:grid-cols-[1fr_auto] text-sm text-muted">
        <div className="space-y-2 max-w-xl">
          <p>
            İndirim Dedektifi bir tüketici bilgilendirme aracıdır; hukuki tavsiye vermez. Kararlar yalnızca kendi kaydettiğimiz fiyat
            geçmişine dayanır ve kaçırdığımız fiyat değişiklikleri olabilir.
          </p>
          <p>
            © 2026 İndirim Dedektifi · {TEAM.map((m) => m.name).join(", ")}
          </p>
        </div>
        <nav className="flex sm:flex-col gap-x-5 gap-y-1.5" aria-label="Alt menü">
          <Link href="/metodoloji" className="hover:text-ink">
            Nasıl çalışır
          </Link>
          <Link href="/endeks" className="hover:text-ink">
            Sahte İndirim Endeksi
          </Link>
          <Link href="/eklenti" className="hover:text-ink">
            Tarayıcı eklentisi
          </Link>
          <Link href="/ekibimiz" className="hover:text-ink">
            Ekibimiz
          </Link>
          <a href="https://github.com/haticeerbas/indirimdedektifi" className="hover:text-ink">
            Kaynak kod
          </a>
        </nav>
      </div>
    </footer>
  );
}
