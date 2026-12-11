import Link from "next/link";
import { TrackForm } from "@/components/track-form";
import { DiscountBar, ProductThumb, VerdictBadge, VerdictTag } from "@/components/verdict";
import { latestCatches } from "@/lib/indexes";
import { formatPct, formatTL } from "@/lib/price";
import { currentUser, repo } from "@/lib/repo";
import { STORE_LABELS } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [user, stats, rows] = await Promise.all([currentUser(), repo.stats(), repo.analysesWithProducts()]);
  const catches = latestCatches(rows, 5);
  const misleadingShare = stats.claims ? stats.misleading / stats.claims : null;

  return (
    <>
      {/* HERO: soru + bağlantı kutusu; sağda imza öğesi olan etiket bir kez "düzeltilir" */}
      <section className="mx-auto max-w-6xl px-5 pt-14 pb-20 grid gap-14 lg:grid-cols-[1.15fr_1fr] items-center">
        <div>
          <h1 className="text-[2.6rem] sm:text-[3.4rem] font-extrabold max-w-[14ch]">Bu indirim gerçek mi?</h1>
          <p className="mt-5 text-lg text-ink-2 max-w-[52ch]">
            Yasaya göre indirim, indirimden önceki son 10 günün en düşük fiyatından hesaplanmalı. Ürün bağlantısını yapıştırın; fiyatını takip edelim,
            ilan edilen indirimi bu kurala göre kontrol edelim ve gerçekten düştüğünde size e-posta gönderelim.
          </p>
          <div className="mt-8 max-w-xl">
            <TrackForm loggedIn={Boolean(user)} />
          </div>
        </div>
        <figure className="flex flex-col items-center lg:items-end pb-8">
          <VerdictTag verdict="fake" claimedPct={0.5} realPct={0.03} listPrice={3999} price={1999} animate />
          <figcaption className="mt-3 text-sm text-muted">Örnek etiket: bir ürün yanıltıcı çıktığında böyle görünür.</figcaption>
        </figure>
      </section>

      {/* SON YAKALANANLAR */}
      <section className="bg-surface border-y border-line">
        <div className="mx-auto max-w-6xl px-5 py-14">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-3xl font-bold">Son yakalanan yanıltıcı indirimler</h2>
              <p className="text-ink-2 mt-2 max-w-[60ch]">
                {misleadingShare !== null ? (
                  <>
                    Son 10 günün en düşük fiyatına göre yanıltıcı çıkan indirim iddiaları:{" "}
                    <strong className="num">{formatPct(misleadingShare)}</strong>{" "}
                    <span className="num text-muted">
                      ({stats.claims} iddiadan {stats.misleading} tanesi)
                    </span>
                    .
                  </>
                ) : (
                  "Ürünler takibe alındıkça yanıltıcı indirimler burada listelenecek."
                )}
              </p>
            </div>
            <Link href="/endeks" className="text-link font-medium hover:underline">
              Sahte İndirim Endeksi&apos;ni gör
            </Link>
          </div>

          {catches.length ? (
            <ul className="divide-y divide-line-soft">
              {catches.map((p) => (
                <li key={p.id}>
                  <Link href={`/urun/${p.id}`} className="grid grid-cols-[auto_1fr] sm:grid-cols-[auto_1fr_15rem] gap-x-4 gap-y-3 py-5 items-center group">
                    <ProductThumb title={p.title} imageUrl={p.imageUrl} />
                    <div className="min-w-0">
                      <p className="font-medium truncate group-hover:underline">{p.title}</p>
                      <p className="text-sm text-muted mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>{STORE_LABELS[p.store]}</span>
                        <span className="num">{formatTL(p.currentPrice)}</span>
                        <VerdictBadge verdict={p.analysis!.verdict} />
                      </p>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <DiscountBar claimedPct={p.analysis!.claimedPct} realPct={p.analysis!.realPct} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2">Henüz yanıltıcı indirim yakalanmadı.</p>
          )}
        </div>
      </section>

      {/* NASIL ÇALIŞIR: gerçek bir sıra olduğu için numaralı */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-3xl font-bold mb-10">Nasıl çalışır</h2>
        <ol className="grid gap-10 md:grid-cols-3">
          {[
            ["Bağlantıyı yapıştırın", "Trendyol ürün sayfasının adresini girin; fiyatını ve üstü çizili fiyatını okuruz. Amazon.com.tr, Hepsiburada ve n11 fiyatları ise tarayıcı eklentisiyle, siz sayfayı ziyaret ettiğinizde kaydedilir."],
            ["Fiyatı kayda alırız", "Fiyat her 3 saatte bir kontrol edilir ve zaman serisi olarak saklanır. Kanıt, kendi kaydımızdır."],
            ["İddiayı yasayla karşılaştırırız", "İndirim başladığında, önceki son 10 günün en düşük fiyatını bulur; gerçek indirimi hesaplar, yanıltıcıysa e-postayla bildiririz."],
          ].map(([t, d], i) => (
            <li key={t} className="grid grid-cols-[auto_1fr] gap-4">
              <span className="font-display text-4xl font-extrabold text-tag-deep num leading-none">{i + 1}</span>
              <div>
                <h3 className="text-xl font-bold">{t}</h3>
                <p className="text-ink-2 mt-2">{d}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-12 text-ink-2 max-w-[70ch]">
          Şu ana kadar <strong className="num">{stats.products.toLocaleString("tr-TR")}</strong> ürün için{" "}
          <strong className="num">{stats.snapshots.toLocaleString("tr-TR")}</strong> fiyat kaydı tuttuk.{" "}
          {stats.lastCheckedAt && (
            <>
              Son fiyat kontrolü:{" "}
              <strong className="num">
                {new Date(stats.lastCheckedAt).toLocaleString("tr-TR", {
                  timeZone: "Europe/Istanbul",
                  day: "numeric",
                  month: "long",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </strong>
              .{" "}
            </>
          )}
          <Link href="/metodoloji" className="text-link hover:underline">
            Yöntemi ve bilinen sınırları okuyun.
          </Link>
        </p>
      </section>
    </>
  );
}
