import type { Metadata } from "next";
import { TEAM } from "@/content/team";

export const metadata: Metadata = { title: "Ekibimiz" };

export default function TeamPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 pt-12">
      <h1 className="text-4xl sm:text-5xl font-extrabold">Ekibimiz</h1>
      <p className="text-lg text-ink-2 mt-4 max-w-[60ch]">
        İndirim Dedektifi&apos;ni iki kişilik bir ekip olarak geliştirdik. Amacımız, e-ticarette sık karşılaşılan &quot;önce bindirim, sonra
        indirim&quot; uygulamasını veriyle görünür kılmak.
      </p>
      <ul className="mt-12 grid gap-10 md:grid-cols-2">
        {TEAM.map((m) => (
          <li key={m.name} className="border-t-4 border-ink pt-6">
            {m.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.photo} alt={m.name} className="size-24 rounded-full object-cover mb-4" />
            ) : null}
            <h2 className="text-2xl font-bold">{m.name}</h2>
            <p className="text-ink-2 mt-1">{m.department}</p>
            <p className="mt-4 font-semibold">{m.role}</p>
            <ul className="mt-2 space-y-1.5 text-ink-2 list-disc pl-5">
              {m.responsibilities.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
