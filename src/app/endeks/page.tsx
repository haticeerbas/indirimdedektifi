import type { Metadata } from "next";
import Link from "next/link";
import { DiscountBar, VerdictBadge } from "@/components/verdict";
import { categoryIndex, latestCatches, storeIndex } from "@/lib/indexes";
import { formatPct, formatTL } from "@/lib/price";
import { repo } from "@/lib/repo";
import { STORE_LABELS } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sahte İndirim Endeksi" };

const SEGMENTS = [
  { key: "genuine", label: "Gerçek", cls: "bg-genuine", text: "text-white" },
  { key: "inflated", label: "Şişirilmiş", cls: "bg-[#c27a0e]", text: "text-white" },
  { key: "fake", label: "Sahte", cls: "bg-fake", text: "text-white" },
] as const;

export default async function IndexPage() {
  const rows = await repo.analysesWithProducts();
  const stores = storeIndex(rows);
  const cats = categoryIndex(rows);
  const hall = latestCatches(rows, 10);
  const total = stores.reduce((n, s) => n + s.claims, 0);
  const misleading = stores.reduce((n, s) => n + s.fake + s.inflated, 0);

  return (
    <div className="mx-auto max-w-6xl px-5 pt-12">
      <h1 className="text-4xl sm:text-5xl font-extrabold">Sahte İndirim Endeksi</h1>
      <p className="text-lg text-ink-2 mt-4 max-w-[64ch]">
        Takip ettiğimiz ürünlerde mağazaların ilan ettiği indirimleri, yasal referansa (indirimden önceki son 10 günün en düşük fiyatı) göre
        sınıflandırıyoruz. Endeks yalnızca karar verecek kadar fiyat geçmişi olan iddiaları sayar.
      </p>

      {total === 0 ? (
        <p className="mt-10 text-ink-2">Henüz karar verilebilen bir indirim iddiası yok. Ürünler takibe alındıkça endeks dolacak.</p>
      ) : (
        <>
          <p className="mt-10 font-display text-2xl sm:text-3xl font-bold max-w-[40ch]">
            İncelenen <span className="num">{total}</span> indirim iddiasının <span className="num">{misleading}</span> tanesi yanıltıcı çıktı
            <span className="text-muted num"> ({formatPct(misleading / total)})</span>.
          </p>

          {/* Mağaza karşılaştırması */}
          <section className="mt-12" aria-labelledby="stores-h">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
              <h2 id="stores-h" className="text-2xl font-bold">
                Mağazaya göre
              </h2>
              <ul className="flex gap-4 text-sm text-ink-2" aria-label="Renk açıklaması">
                {SEGMENTS.map((s) => (
                  <li key={s.key} className="inline-flex items-center gap-1.5">
                    <span className={`inline-block size-3 rounded-sm ${s.cls}`} /> {s.label}
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-8">
              {stores.map((s) => (
                <div key={s.store} className="grid gap-4 md:grid-cols-[10rem_1fr_16rem] items-center">
                  <div>
                    <p className="font-display text-xl font-bold">{STORE_LABELS[s.store]}</p>
                    <p className="text-sm text-muted num">{s.claims} iddia</p>
                  </div>
                  {s.claims ? (
                    <div className="flex h-10 gap-[2px] rounded-lg overflow-hidden" role="img" aria-label={`${STORE_LABELS[s.store]}: ${s.genuine} gerçek, ${s.inflated} şişirilmiş, ${s.fake} sahte`}>
                      {SEGMENTS.map((seg) => {
                        const n = s[seg.key];
                        if (!n) return null;
                        const w = (n / s.claims) * 100;
                        return (
                          <div
                            key={seg.key}
                            className={`${seg.cls} ${seg.text} flex items-center px-2.5 text-sm font-semibold num whitespace-nowrap overflow-hidden`}
                            style={{ width: `${w}%` }}
                            title={`${seg.label}: ${n} (${formatPct(n / s.claims)})`}
                          >
                            {w >= 14 ? `${seg.label} ${formatPct(n / s.claims)}` : formatPct(n / s.claims)}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-muted">Henüz veri yok</p>
                  )}
                  <div>
                    <p className="text-sm text-muted mb-1">Ortalama indirim</p>
                    <DiscountBar claimedPct={s.claims ? s.avgClaimed : null} realPct={s.avgReal} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Kategoriler */}
          <section className="mt-16 grid gap-12 lg:grid-cols-2" aria-label="Kategori ve liste">
            <div>
              <h2 className="text-2xl font-bold mb-5">Kategoriye göre yanıltıcı oranı</h2>
              <table className="w-full text-left">
                <thead className="text-sm text-muted border-b border-line">
                  <tr>
                    <th className="font-medium py-2">Kategori</th>
                    <th className="font-medium py-2 w-1/2">Yanıltıcı</th>
                    <th className="font-medium py-2 text-right">İddia</th>
                  </tr>
                </thead>
                <tbody>
                  {cats.map((c) => {
                    const r = c.misleading / c.claims;
                    return (
                      <tr key={c.category} className="border-b border-line-soft">
                        <td className="py-3 pr-3">{c.category}</td>
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 rounded-full bg-line-soft overflow-hidden">
                              <div className="h-full bg-fake rounded-full" style={{ width: `${r * 100}%` }} />
                            </div>
                            <span className="text-sm num w-11 text-right">{formatPct(r)}</span>
                          </div>
                        </td>
                        <td className="py-3 text-right num text-muted">{c.claims}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div>
              <h2 className="text-2xl font-bold mb-5">En büyük farklar</h2>
              <ol className="divide-y divide-line-soft">
                {hall.map((p) => (
                  <li key={p.id} className="py-3">
                    <Link href={`/urun/${p.id}`} className="block group">
                      <p className="font-medium group-hover:underline line-clamp-1">{p.title}</p>
                      <p className="text-sm text-muted mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>{STORE_LABELS[p.store]}</span>
                        <span className="num">{formatTL(p.currentPrice)}</span>
                        <span className="num">
                          iddia {formatPct(p.analysis!.claimedPct)} · gerçek {formatPct(Math.max(0, p.analysis!.realPct ?? 0))}
                        </span>
                        <VerdictBadge verdict={p.analysis!.verdict} />
                      </p>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </>
      )}

      <p className="mt-16 text-sm text-muted max-w-[70ch]">
        Endeks, kullanıcıların takibe aldığı ürünlerden oluşur; mağazaların tüm kataloğunu temsil etmez. Bir indirim, fiyatını yalnızca
        bizim kaydettiğimiz anlarda görebildiğimiz için kaçırdığımız kısa süreli fiyat değişiklikleri olabilir.{" "}
        <Link href="/metodoloji" className="text-link hover:underline">
          Yöntemin ayrıntıları
        </Link>
      </p>
    </div>
  );
}
