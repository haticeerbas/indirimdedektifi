import Link from "next/link";
import { currentUser } from "@/lib/repo";
import { Logo } from "./logo";

export async function SiteHeader() {
  const user = await currentUser();
  return (
    <header className="border-b border-line bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75 sticky top-0 z-30">
      <div className="mx-auto max-w-6xl px-4 sm:px-5 h-16 flex items-center gap-3 sm:gap-6">
        <Link href="/" className="flex items-center gap-2.5 no-underline shrink-0" aria-label="İndirim Dedektifi ana sayfa">
          <Logo className="h-7 w-7" />
          <span className="font-display text-[1.05rem] sm:text-[1.15rem] font-bold tracking-tight whitespace-nowrap">İndirim Dedektifi</span>
        </Link>
        <nav className="ml-auto flex items-center gap-0.5 sm:gap-1 text-[0.95rem]" aria-label="Ana menü">
          <NavLink href="/endeks">Endeks</NavLink>
          <NavLink href="/metodoloji" className="hidden sm:inline-flex">
            Nasıl çalışır
          </NavLink>
          <NavLink href="/eklenti" className="hidden md:inline-flex">
            Eklenti
          </NavLink>
          <NavLink href="/ekibimiz" className="hidden lg:inline-flex">
            Ekibimiz
          </NavLink>
          {user ? (
            <Link
              href="/panel"
              className="ml-2 inline-flex items-center rounded-full bg-ink text-white px-4 h-9 font-medium hover:bg-ink-2"
            >
              Takiplerim
            </Link>
          ) : (
            <Link
              href="/giris"
              className="ml-2 inline-flex items-center rounded-full border border-ink px-4 h-9 font-medium hover:bg-ink hover:text-white"
            >
              Giriş yap
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

function NavLink({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={`${className || "inline-flex"} items-center px-3 h-9 rounded-full text-ink-2 hover:text-ink hover:bg-line-soft whitespace-nowrap`}>
      {children}
    </Link>
  );
}
