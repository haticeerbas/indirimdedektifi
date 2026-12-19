import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ComplaintButton } from "@/components/complaint-button";
import { PriceChart, type ChartPoint } from "@/components/price-chart";
import { ProductThumb, VerdictTag } from "@/components/verdict";
import { WatchSettings } from "@/components/watch-settings";
import { explainAnalysis, explainTemplate } from "@/lib/ai";
import { cachedOrTemplate } from "@/lib/ai-cache";
import { analyzeDiscount, DAY, LEGAL_WINDOW_DAYS, type DiscountAnalysis } from "@/lib/detector";
import { forecast, type Forecast } from "@/lib/forecast";
import { formatPct, formatTL } from "@/lib/price";
import { currentUser, repo } from "@/lib/repo";
import { isNicknameEmail } from "@/lib/nickname";
import { staleDays, staleNotice } from "@/lib/stale";
import { STORE_LABELS, type Product } from "@/lib/types";

export const dynamic = "force-dynamic";
// Arka planda süren yapay zekâ üretimi için (bkz. cachedOrTemplate).
export const maxDuration = 120;

export async function generateMetadata({ params }: PageProps<"/urun/[id]">): Promise<Metadata> {
  const { id } = await params;
  const d = await repo.getProduct(id);
  return { title: d?.product.title ?? "Ürün bulunamadı" };
}

const longDate = (iso: string) => new Date(iso).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", year: "numeric" });

export default async function ProductPage({ params }: PageProps<"/urun/[id]">) {
  const { id } = await params;
  const [detail, user] = await Promise.all([repo.getProduct(id), currentUser()]);
  if (!detail) notFound();
  const { product, snapshots, matches } = detail;
  const watch = user ? await repo.getWatch(user.id, id) : null;

  const a = analyzeDiscount(snapshots);
  const f = forecast(snapshots, { store: product.store, verdict: a.verdict });
  const points: ChartPoint[] = snapshots.map((s) => ({ t: Date.parse(s.capturedAt), price: s.price, list: s.listPrice }));
  const windowEnd = a.discountStartedAt ? Date.parse(a.discountStartedAt) : null;
  const windowStart = windowEnd ? windowEnd - LEGAL_WINDOW_DAYS * DAY : null;
  const misleading = a.verdict === "fake" || a.verdict === "inflated";

  return (
    <div className="mx-auto max-w-6xl px-5 pt-8">
      <nav aria-label="Konum" className="text-sm text-muted mb-6">
        <Link href="/panel" className="hover:text-ink">
          Takiplerim
        </Link>
        {product.category ? <span> / {product.category}</span> : null}
      </nav>

      <header className="flex gap-4 items-start">
        <ProductThumb title={product.title} imageUrl={product.imageUrl} size={72} />
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold">{product.title}</h1>
          <p className="text-muted mt-2 text-sm flex flex-wrap gap-x-4 gap-y-1">
            <span>{STORE_LABELS[product.store]}</span>
            {product.brand ? <span>{product.brand}</span> : null}
            <span>Son kontrol: {new Date(product.lastCheckedAt).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" })}</span>
            {!product.inStock ? <span className="text-fake font-medium">Stokta yok</span> : null}
          </p>
        </div>
      </header>

      {(() => {
        const days = staleDays(product.store, product.lastCheckedAt);
        return days !== null ? (
          <p role="status" className="mt-6 rounded-lg border border-inflated bg-inflated-bg text-inflated px-4 py-3 text-sm font-medium">
            {staleNotice(days)}
          </p>
        ) : null;
      })()}

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-12">
          {/* KARAR */}
          <section className="grid gap-10 md:grid-cols-[auto_1fr] items-center">
            <div className="pb-6 pr-4">
              <VerdictTag verdict={a.verdict} claimedPct={a.claimedPct} realPct={a.realPct} listPrice={a.listPrice} price={a.price} />
            </div>
            <div>
              <h2 className="sr-only">Karar</h2>
              <p className="text-lg leading-relaxed">{a.summary}</p>
              <Evidence a={a} communityCount={snapshots.filter((x) => x.source === "extension").length} />
            </div>
          </section>

          {/* GRAFİK */}
          <section className="bg-surface border border-line rounded-2xl p-5 sm:p-6">
            <PriceChart points={points} windowStart={windowStart} windowEnd={windowEnd} referencePrice={a.claimedPct !== null ? a.referencePrice : null} />
          </section>

          {/* YAPAY ZEKÂ NOTU */}
          <section>
            <h2 className="text-xl font-bold mb-3">Dedektifin notu</h2>
            <Suspense fallback={<p className="text-muted animate-pulse">Not yazılıyor…</p>}>
              <AiNote product={product} a={a} f={f} />
            </Suspense>
          </section>
        </div>

        <aside className="space-y-6">
          <ForecastCard f={f} />

          <section className="bg-surface border border-line rounded-2xl p-5">
            <h2 className="font-display text-lg font-bold mb-3">Bildirimler</h2>
            <WatchSettings
              productId={product.id}
              tracked={Boolean(watch)}
              loggedIn={Boolean(user)}
              emailAlerts={!isNicknameEmail(user?.email)}
              productUrl={product.url}
              targetPrice={watch?.targetPrice ?? null}
              notifyOnDrop={watch?.notifyOnDrop ?? true}
              notifyOnFake={watch?.notifyOnFake ?? true}
            />
          </section>

          {misleading ? (
            <section className="bg-surface border border-line rounded-2xl p-5">
              <h2 className="font-display text-lg font-bold mb-3">Şikâyet et</h2>
              <ComplaintButton productId={product.id} />
            </section>
          ) : null}

          {matches.length ? (
            <section className="bg-surface border border-line rounded-2xl p-5">
              <h2 className="font-display text-lg font-bold mb-3">Diğer mağazada</h2>
              <ul className="space-y-3">
                {matches.map((m) => {
                  const diff = (m.currentPrice - product.currentPrice) / product.currentPrice;
                  return (
                    <li key={m.id}>
                      <Link href={`/urun/${m.id}`} className="flex justify-between gap-3 hover:underline">
                        <span>{STORE_LABELS[m.store]}</span>
                        <span className="num font-semibold">{formatTL(m.currentPrice)}</span>
                      </Link>
                      <p className={`text-sm ${diff < 0 ? "text-genuine" : "text-muted"}`}>
                        {diff < 0 ? `${formatPct(-diff)} daha ucuz` : diff > 0 ? `${formatPct(diff)} daha pahalı` : "Aynı fiyat"}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          <a
            href={product.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="flex items-center justify-center h-11 rounded-xl border border-line bg-surface font-medium hover:border-ink"
          >
            Ürünü {STORE_LABELS[product.store]}&apos;da aç
          </a>
        </aside>
      </div>
    </div>
  );
}

function Evidence({ a, communityCount }: { a: DiscountAnalysis; communityCount: number }) {
  const items: [string, string][] = [];
  if (a.discountStartedAt) items.push(["İndirimin görüldüğü ilk gün", longDate(a.discountStartedAt)]);
  if (a.referencePrice && a.referenceAt && a.claimedPct !== null)
    items.push(["Önceki 10 günün en düşük fiyatı", `${formatTL(a.referencePrice)} (${longDate(a.referenceAt)})`]);
  if (a.priceHike) items.push(["İndirimden önceki zam", `${formatTL(a.priceHike.fromPrice)} → ${formatTL(a.priceHike.toPrice)}`]);
  if (a.listPriceNeverCharged) items.push(["Üstü çizili fiyat", "Son 10 günde hiç uygulanmamış"]);
  items.push(["Dayanak", `${a.dataPoints} fiyat kaydı, indirim öncesi ${a.coverageDays} gün`]);
  if (communityCount > 0) items.push(["Veri kaynağı", `${communityCount} kayıt eklenti kullanıcılarının ziyaretlerinden`]);
  return (
    <dl className="mt-6 grid gap-x-6 gap-y-3 sm:grid-cols-2 text-sm">
      {items.map(([k, v]) => (
        <div key={k} className="border-l-2 border-tag pl-3">
          <dt className="text-muted">{k}</dt>
          <dd className="font-medium num">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const ACTION_COPY = {
  al: { title: "Şimdi almak mantıklı", tone: "text-genuine" },
  bekle: { title: "Beklemek daha iyi", tone: "text-fake" },
  notr: { title: "Net bir sinyal yok", tone: "text-ink" },
} as const;

function ForecastCard({ f }: { f: Forecast }) {
  const c = ACTION_COPY[f.action];
  return (
    <section className="bg-surface border border-line rounded-2xl p-5">
      <h2 className="text-sm font-medium text-muted">Şimdi al mı, bekle mi?</h2>
      <p className={`font-display text-2xl font-extrabold mt-1 ${c.tone}`}>{c.title}</p>
      <div className="mt-3" aria-label={`Güven ${Math.round(f.confidence * 100)} / 100`}>
        <div className="h-1.5 rounded-full bg-line-soft overflow-hidden">
          <div className="h-full bg-ink rounded-full" style={{ width: `${Math.max(6, f.confidence * 100)}%` }} />
        </div>
        <p className="text-xs text-muted mt-1 num">Güven: {Math.round(f.confidence * 100)}/100</p>
      </div>
      <ul className="mt-4 space-y-2 text-sm text-ink-2 list-disc pl-4">
        {f.reasons.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted num">
        Kayıtlı aralık: {formatTL(f.stats.min90)} – {formatTL(f.stats.max90)}
        {f.stats.nextCampaign ? ` · ${f.stats.nextCampaign.name}: ${f.stats.nextCampaign.daysUntil} gün` : ""}
      </p>
    </section>
  );
}

async function AiNote({ product, a, f }: { product: Product; a: DiscountAnalysis; f: Forecast }) {
  const key = `v5:${a.verdict}:${a.price}:${a.referencePrice}:${f.action}:${a.discountStartedAt?.slice(0, 10) ?? ""}`;
  const note = await cachedOrTemplate(product.id, "explain", key, () => explainAnalysis(product, a, f), () => explainTemplate(a, f));
  return (
    <div className="border-l-4 border-tag pl-5">
      <p className="text-lg leading-relaxed max-w-[68ch] whitespace-pre-line">{note.text}</p>
      <p className="text-xs text-muted mt-2">
        {note.byAi
          ? "Bu not, yukarıdaki sayısal analiz Gemini'ye verilerek yazıldı. Kararı yapay zekâ değil, test edilmiş algoritma verir."
          : note.pending
            ? "Yapay zekâ notu hazırlanıyor; şimdilik aynı verilerle hazırlanan şablon metin gösteriliyor. Sayfayı biraz sonra yenileyin."
            : "Yapay zekâ şu anda yanıt vermediği için aynı verilerle hazırlanan şablon metin gösteriliyor."}
      </p>
    </div>
  );
}
