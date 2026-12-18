import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TrackForm } from "@/components/track-form";
import { ProductThumb, VerdictBadge } from "@/components/verdict";
import { formatTL } from "@/lib/price";
import { currentUser, repo } from "@/lib/repo";
import { displayName, isNicknameEmail } from "@/lib/nickname";
import { staleDays } from "@/lib/stale";
import { STORE_LABELS } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Takiplerim" };

const ALERT_LABEL = {
  price_drop: "Fiyat düştü",
  target_hit: "Hedef fiyat",
  fake_discount: "Yanıltıcı indirim",
  out_of_stock: "Stokta kalmadı",
  back_in_stock: "Yeniden stokta",
  unavailable: "Ürün bulunamıyor",
} as const;
const NEGATIVE_ALERTS = new Set(["fake_discount", "out_of_stock", "unavailable"]);
const EMAIL_LABEL: Record<string, string> = {
  sent: "E-posta gönderildi",
  failed: "E-posta gönderilemedi",
  skipped: "E-posta gönderilmedi",
};

export default async function PanelPage({ searchParams }: PageProps<"/panel">) {
  const user = await currentUser();
  const { ekle, hata, yeni } = await searchParams;
  if (!user) redirect(`/giris${typeof ekle === "string" ? `?ekle=${encodeURIComponent(ekle)}` : ""}`);
  const [watches, alerts] = await Promise.all([repo.listWatches(user.id), repo.listAlerts(user.id, 8)]);

  return (
    <div className="mx-auto max-w-6xl px-5 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Takiplerim</h1>
          {yeni === "1" && isNicknameEmail(user.email) ? (
            <div role="status" className="mt-4 rounded-xl border border-genuine bg-genuine-bg px-4 py-3 text-genuine">
              <p className="font-semibold">Hesabınız açıldı. Kullanıcı adınız: <span className="font-display text-xl">{displayName(user.email)}</span></p>
              <p className="text-sm mt-1">Bu adı not alın; giriş yaparken bu adı ve belirlediğiniz şifreyi kullanacaksınız.</p>
            </div>
          ) : null}
          <p className="text-muted mt-1">{displayName(user.email)}</p>
          {isNicknameEmail(user.email) ? (
            <p className="text-sm text-muted mt-1">
              Kullanıcı adıyla girdiğiniz için bildirimler e-postayla değil, yalnızca bu sayfada görünür.{" "}
              <Link href="/sifre-degistir" className="underline underline-offset-4 hover:text-ink">
                Şifre değiştir
              </Link>
            </p>
          ) : null}
        </div>
        {!user.isDemo ? (
          <form action="/auth/signout" method="post">
            <button className="text-sm text-ink-2 hover:text-ink underline underline-offset-4">Çıkış yap</button>
          </form>
        ) : null}
      </div>

      <div className="mt-8 max-w-2xl">
        <TrackForm loggedIn size="md" initialUrl={typeof ekle === "string" ? ekle : ""} />
      </div>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="watches-h">
          <h2 id="watches-h" className="sr-only">
            Takip edilen ürünler
          </h2>
          {watches.length === 0 ? (
            <div className="border-2 border-dashed border-line rounded-2xl p-10 text-center">
              <p className="font-display text-xl font-bold">Henüz takip ettiğiniz ürün yok</p>
              <p className="text-ink-2 mt-2">Yukarıya bir Trendyol ya da Amazon.com.tr ürün bağlantısı yapıştırarak başlayın.</p>
            </div>
          ) : (
            <table className="w-full text-left">
              <thead className="text-sm text-muted border-b border-line">
                <tr>
                  <th className="font-medium py-2">Ürün</th>
                  <th className="font-medium py-2 text-right hidden sm:table-cell">Fiyat</th>
                  <th className="font-medium py-2 pl-4 text-right hidden md:table-cell">Hedef</th>
                  <th className="font-medium py-2 pl-4 hidden sm:table-cell">Durum</th>
                </tr>
              </thead>
              <tbody>
                {watches.map((w) => {
                  const p = w.product;
                  const hit = w.targetPrice !== null && p.currentPrice <= w.targetPrice;
                  return (
                    <tr key={w.id} className="border-b border-line-soft align-middle">
                      <td className="py-4 pr-3">
                        <Link href={`/urun/${p.id}`} className="flex items-center gap-3 group">
                          <ProductThumb title={p.title} imageUrl={p.imageUrl} size={48} />
                          <span className="min-w-0">
                            <span className="block font-medium group-hover:underline line-clamp-2">{p.title}</span>
                            <span className="block text-sm text-muted">{STORE_LABELS[p.store]}</span>
                            {(() => {
                              const days = staleDays(p.store, p.lastCheckedAt);
                              return days !== null ? (
                                <span className="block text-sm text-inflated font-medium">
                                  {days} gündür fiyat gelmedi; kaldırılmış ya da tükenmiş olabilir
                                </span>
                              ) : !p.inStock ? (
                                <span className="block text-sm text-fake font-medium">Stokta yok</span>
                              ) : null;
                            })()}
                            <span className="sm:hidden mt-1 flex items-center gap-2 text-sm num">
                              {formatTL(p.currentPrice)} {p.analysis ? <VerdictBadge verdict={p.analysis.verdict} /> : null}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="py-4 text-right num font-semibold hidden sm:table-cell whitespace-nowrap">{formatTL(p.currentPrice)}</td>
                      <td className={`py-4 pl-4 text-right num hidden md:table-cell whitespace-nowrap ${hit ? "text-genuine font-semibold" : "text-muted"}`}>
                        {w.targetPrice ? formatTL(w.targetPrice) : "—"}
                      </td>
                      <td className="py-4 pl-4 hidden sm:table-cell">{p.analysis ? <VerdictBadge verdict={p.analysis.verdict} /> : null}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <aside>
          <h2 className="font-display text-lg font-bold mb-4">Son bildirimler</h2>
          {alerts.length === 0 ? (
            <p className="text-sm text-muted">{isNicknameEmail(user.email)
                ? "Fiyat düştüğünde, yanıltıcı bir indirim başladığında ya da ürün stoktan çıktığında burada göreceksiniz."
                : "Fiyat düştüğünde, yanıltıcı bir indirim başladığında ya da ürün stoktan çıktığında burada ve e-postanızda göreceksiniz."}</p>
          ) : (
            <ol className="space-y-5">
              {alerts.map((al) => (
                <li key={al.id} className="border-l-2 border-line pl-4">
                  <p className={`text-sm font-semibold ${NEGATIVE_ALERTS.has(al.kind) ? "text-fake" : "text-genuine"}`}>{ALERT_LABEL[al.kind]}</p>
                  <Link href={`/urun/${al.productId}`} className="block text-sm font-medium hover:underline line-clamp-1 mt-0.5">
                    {al.productTitle}
                  </Link>
                  <p className="text-sm text-ink-2 mt-1 line-clamp-3">{al.message}</p>
                  <p className="text-xs text-muted mt-1">
                    {new Date(al.createdAt).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long" })}
                    {!isNicknameEmail(user.email) && al.emailStatus && EMAIL_LABEL[al.emailStatus] ? ` · ${EMAIL_LABEL[al.emailStatus]}` : null}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>

      {!user.isDemo ? (
        <section id="hesap-sil" className="mt-16 max-w-xl border-t border-line pt-8">
          <h2 className="font-display text-lg font-bold">Hesabımı sil</h2>
          <p className="text-sm text-ink-2 mt-2">
            Hesabınız, takipleriniz ve bildirimleriniz kalıcı olarak silinir; bu işlem geri alınamaz. Ürünlerin fiyat geçmişi kişisel veri
            içermediği için sitede kalır.
          </p>
          <form action="/auth/delete" method="post" className="mt-4 space-y-3">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="onay" value="evet" required className="mt-1" />
              <span>Hesabımı ve tüm takiplerimi kalıcı olarak silmek istiyorum.</span>
            </label>
            {hata === "silme_onay" || hata === "silme" ? (
              <p role="alert" className="text-sm text-fake">
                {hata === "silme" ? "Hesap silinemedi. Birkaç dakika sonra tekrar deneyin." : "Silmek için kutuyu işaretleyin."}
              </p>
            ) : null}
            <button className="h-11 px-5 rounded-xl border border-fake text-fake font-semibold hover:bg-fake hover:text-white">Hesabımı sil</button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
