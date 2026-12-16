import type { SupabaseClient } from "@supabase/supabase-js";
import { confirmSameProduct } from "./ai";
import { decideAlerts } from "./alerts";
import { analyzeDiscount, DAY, type DiscountAnalysis } from "./detector";
import { alertMessage, sendAlertEmail, type AlertEmail } from "./email";
import { bestCandidate, NO_AI_THRESHOLD } from "./matching";
import { scrapeProduct, BlockedError, NotFoundError } from "./scrapers";
import { isNicknameEmail } from "./nickname";
import { STALE_AFTER_DAYS, staleDays } from "./stale";
import { EXTENSION_STORES, SERVER_STORES, type PriceSnapshot, type ScrapedProduct, type SnapshotSource, type Store } from "./types";

/**
 * VERİ TOPLAMA ÇEKİRDEĞİ (Supabase)
 * Hem "ürün ekle" isteği hem zamanlanmış worker bu fonksiyonları kullanır.
 */

/** Fiyat değişmediyse en fazla bu sıklıkta "kalp atışı" kaydı yazılır (tabloyu şişirmemek için). */
const HEARTBEAT_HOURS = 20;

export const toSnapshot = (r: {
  price: number | string;
  list_price: number | string | null;
  in_stock: boolean;
  captured_at: string;
  source?: string | null;
}): PriceSnapshot => ({
  price: Number(r.price),
  listPrice: r.list_price === null ? null : Number(r.list_price),
  inStock: r.in_stock,
  capturedAt: r.captured_at,
  source: (r.source as SnapshotSource | null | undefined) ?? "server",
});

/** Göç (002) henüz çalıştırılmadıysa "source" sütunu yoktur: Postgres hata kodu 42703. */
const missingColumn = (e: { code?: string } | null) => e?.code === "42703" || e?.code === "PGRST204";

export async function loadSnapshots(db: SupabaseClient, productId: string, days = 120): Promise<PriceSnapshot[]> {
  const since = new Date(Date.now() - days * DAY).toISOString();
  const q = (cols: string) =>
    db.from("price_snapshots").select(cols).eq("product_id", productId).gte("captured_at", since).order("captured_at", { ascending: true });
  let { data, error } = await q("price, list_price, in_stock, captured_at, source");
  if (missingColumn(error)) ({ data, error } = await q("price, list_price, in_stock, captured_at"));
  if (error) throw error;
  return ((data ?? []) as unknown as Parameters<typeof toSnapshot>[0][]).map(toSnapshot);
}

/** Ürünün en son fiyat kaydı (yoksa null). */
export async function lastSnapshot(db: SupabaseClient, store: string, externalId: string): Promise<PriceSnapshot | null> {
  const { data: prod } = await db.from("products").select("id").eq("store", store).eq("external_id", externalId).maybeSingle();
  if (!prod) return null;
  const q = (cols: string) =>
    db.from("price_snapshots").select(cols).eq("product_id", prod.id).order("captured_at", { ascending: false }).limit(1).maybeSingle();
  const first = await q("price, list_price, in_stock, captured_at, source");
  const data = missingColumn(first.error) ? (await q("price, list_price, in_stock, captured_at")).data : first.data;
  return data ? toSnapshot(data as unknown as Parameters<typeof toSnapshot>[0]) : null;
}

export interface SaveResult {
  productId: string;
  isNew: boolean;
  previousPrice: number | null;
  /** Bir önceki kayıttaki stok durumu (ilk kayıtta null) ve şu anki durum. */
  previousInStock: boolean | null;
  inStock: boolean;
  analysis: DiscountAnalysis;
}

/** Okunan ürünü kaydeder, gerekiyorsa yeni fiyat kaydı ekler ve analizi günceller. */
export async function saveScrape(db: SupabaseClient, p: ScrapedProduct, source: SnapshotSource = "server"): Promise<SaveResult> {
  const { data: existing } = await db
    .from("products")
    .select("id")
    .eq("store", p.store)
    .eq("external_id", p.externalId)
    .maybeSingle();

  const row = {
    store: p.store,
    external_id: p.externalId,
    url: p.canonicalUrl,
    title: p.title,
    brand: p.brand,
    image_url: p.imageUrl,
    category: p.category,
    current_price: p.price,
    list_price: p.listPrice,
    currency: p.currency,
    in_stock: p.inStock,
    last_checked_at: new Date().toISOString(),
    last_error: null,
    fail_count: 0,
  };
  const { data: up, error } = await db.from("products").upsert(row, { onConflict: "store,external_id" }).select("id").single();
  if (error) throw error;
  const productId = up.id as string;

  const { data: last } = await db
    .from("price_snapshots")
    .select("price, list_price, in_stock, captured_at")
    .eq("product_id", productId)
    .order("captured_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const prev = last ? toSnapshot(last) : null;
  const changed =
    !prev ||
    prev.price !== p.price ||
    (prev.listPrice ?? 0) !== (p.listPrice ?? 0) ||
    prev.inStock !== p.inStock ||
    Date.now() - Date.parse(prev.capturedAt) > HEARTBEAT_HOURS * 3600 * 1000;
  if (changed) {
    const row = { product_id: productId, price: p.price, list_price: p.listPrice, in_stock: p.inStock };
    let { error: e2 } = await db.from("price_snapshots").insert({ ...row, source });
    if (missingColumn(e2)) ({ error: e2 } = await db.from("price_snapshots").insert(row));
    if (e2) throw e2;
  }

  const analysis = analyzeDiscount(await loadSnapshots(db, productId));
  await db.from("analyses").upsert({
    product_id: productId,
    verdict: analysis.verdict,
    claimed_pct: analysis.claimedPct,
    real_pct: analysis.realPct,
    reference_price: analysis.referencePrice,
    discount_started_at: analysis.discountStartedAt,
    price_hike: Boolean(analysis.priceHike),
    summary: analysis.summary,
    updated_at: new Date().toISOString(),
  });
  await db.from("verdict_log").upsert({
    product_id: productId,
    day: new Date().toISOString().slice(0, 10),
    verdict: analysis.verdict,
    claimed_pct: analysis.claimedPct,
    real_pct: analysis.realPct,
  });

  if (!existing) await tryMatch(db, productId, p).catch((e) => console.warn("[match]", e));
  return { productId, isNew: !existing, previousPrice: prev?.price ?? null, previousInStock: prev?.inStock ?? null, inStock: p.inStock, analysis };
}

/** Yeni ürünü diğer mağazadaki aynı ürünle eşleştirmeyi dener. */
async function tryMatch(db: SupabaseClient, productId: string, p: ScrapedProduct) {
  const { data: pool } = await db.from("products").select("id, title, match_group").neq("store", p.store).limit(2000);
  const best = bestCandidate(p.title, pool ?? []);
  if (!best) return;
  const ai = await confirmSameProduct(p.title, best.item.title);
  const same = ai ?? best.score >= NO_AI_THRESHOLD;
  if (!same) return;
  const group = (best.item.match_group as string | null) ?? crypto.randomUUID();
  await db.from("products").update({ match_group: group }).in("id", [productId, best.item.id]);
}

/** Ürün için tanımlı takipleri değerlendirir ve gerekli e-postaları gönderir. */
export async function processAlerts(db: SupabaseClient, productId: string, title: string, res: SaveResult) {
  const { data: watches } = await db.from("watches").select("*").eq("product_id", productId);
  let sent = 0;
  for (const w of watches ?? []) {
    const kinds = decideAlerts({
      price: res.analysis.price,
      previousPrice: res.previousPrice,
      verdict: res.analysis.verdict,
      inStock: res.inStock,
      previousInStock: res.previousInStock,
      watch: {
        targetPrice: w.target_price === null ? null : Number(w.target_price),
        notifyOnDrop: w.notify_on_drop,
        notifyOnFake: w.notify_on_fake,
        lastNotifiedPrice: w.last_notified_price === null ? null : Number(w.last_notified_price),
        lastNotifiedVerdict: w.last_notified_verdict,
      },
    });
    if (!kinds.length) continue;
    const { data: u } = await db.auth.admin.getUserById(w.user_id);
    const to = u?.user?.email;
    for (const kind of kinds) {
      const mail: AlertEmail = {
        to: to ?? "",
        kind,
        productTitle: title,
        productId,
        price: res.analysis.price,
        previousPrice: res.previousPrice,
        targetPrice: w.target_price === null ? null : Number(w.target_price),
        claimedPct: res.analysis.claimedPct,
        realPct: res.analysis.realPct,
        summary: res.analysis.summary,
      };
      await deliverAlert(db, w, productId, mail);
      sent++;
    }
    await db
      .from("watches")
      .update({
        last_notified_price: kinds.some((k) => k === "price_drop" || k === "target_hit") ? res.analysis.price : w.last_notified_price,
        last_notified_verdict: kinds.includes("fake_discount") ? res.analysis.verdict : w.last_notified_verdict,
      })
      .eq("id", w.id);
  }
  return sent;
}

/** Bildirimi e-postayla gönderir (adres varsa) ve paneldeki bildirim listesine kaydeder. */
async function deliverAlert(db: SupabaseClient, w: { id: string; user_id: string }, productId: string, mail: AlertEmail) {
  // Kullanıcı adıyla açılan hesapların adresi sahte: onlara e-posta gönderilmez, bildirim panelde görünür
  const status = mail.to && !isNicknameEmail(mail.to) ? await sendAlertEmail(mail) : "skipped";
  const { error } = await db.from("alerts").insert({
    watch_id: w.id,
    user_id: w.user_id,
    product_id: productId,
    kind: mail.kind,
    message: alertMessage(mail),
    email_status: status,
  });
  if (error) console.error("[alerts] kaydedilemedi:", error.message);
}

/** Ürün sayfasına art arda bu kadar kez ulaşılamazsa "ürün bulunamıyor" bildirimi gönderilir. */
export const UNAVAILABLE_AFTER = 2;

/** Kaldırılmış görünen bir ürünü takip eden herkese bir kez bildirim gönderir. */
async function notifyUnavailable(db: SupabaseClient, productId: string, title: string, price: number, staleDays?: number): Promise<number> {
  const { data: watches } = await db.from("watches").select("id, user_id").eq("product_id", productId);
  let sent = 0;
  for (const w of watches ?? []) {
    const { data: u } = await db.auth.admin.getUserById(w.user_id);
    await deliverAlert(db, w, productId, { to: u?.user?.email ?? "", kind: "unavailable", productTitle: title, productId, price, staleDays });
    sent++;
  }
  return sent;
}

export interface CollectSummary {
  checked: number;
  updated: number;
  failed: number;
  blocked: number;
  alerts: number;
  errors: string[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Takip edilen ürünleri sırayla tarar. En uzun süredir kontrol edilmeyenler önce gelir.
 * Siteleri yormamak için istekler arasında rastgele 2-5 sn beklenir.
 */
export async function runCollection(db: SupabaseClient, opts: { limit?: number; delayMs?: [number, number] } = {}): Promise<CollectSummary> {
  const limit = opts.limit ?? 60;
  const [minDelay, maxDelay] = opts.delayMs ?? [2000, 5000];
  const { data: watched } = await db.from("watches").select("product_id");
  const ids = [...new Set((watched ?? []).map((w) => w.product_id as string))];
  const summary: CollectSummary = { checked: 0, updated: 0, failed: 0, blocked: 0, alerts: 0, errors: [] };
  if (!ids.length) return summary;

  const { data: products } = await db
    .from("products")
    .select("id, url, title, fail_count, current_price")
    .in("id", ids)
    .in("store", SERVER_STORES)
    .order("last_checked_at", { ascending: true })
    .limit(limit);

  for (const [i, prod] of (products ?? []).entries()) {
    if (i > 0) await sleep(minDelay + Math.random() * (maxDelay - minDelay));
    summary.checked++;
    try {
      const scraped = await scrapeProduct(prod.url);
      const res = await saveScrape(db, scraped);
      summary.updated++;
      summary.alerts += await processAlerts(db, prod.id, scraped.title, res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (err instanceof BlockedError) summary.blocked++;
      else summary.failed++;
      summary.errors.push(`${prod.title.slice(0, 40)}: ${msg}`);
      const failCount = (prod.fail_count ?? 0) + 1;
      await db
        .from("products")
        .update({ last_error: msg, fail_count: failCount, last_checked_at: new Date().toISOString() })
        .eq("id", prod.id);
      // Yalnızca eşiğe ilk ulaşıldığında bildirilir; ürün tekrar okunursa fail_count sıfırlanır.
      if (err instanceof NotFoundError && failCount === UNAVAILABLE_AFTER) {
        summary.alerts += await notifyUnavailable(db, prod.id, prod.title, Number(prod.current_price ?? 0)).catch((e) => {
          console.error("[collect] kaldırılma bildirimi", e);
          return 0;
        });
      }
    }
  }
  return summary;
}

/**
 * Eklentiyle toplanan (Amazon, Hepsiburada, n11) ve takip edilen ürünlerden STALE_AFTER_DAYS
 * gündür fiyat gelmeyenleri bulur ve takip edenlere bir kez bildirir. Ürün yeniden okunduğunda
 * saveScrape fail_count'u sıfırlar; böylece veri tekrar eskirse uyarı yeniden gönderilir.
 */
export async function runStaleCheck(db: SupabaseClient, now = Date.now()): Promise<number> {
  const { data: watched } = await db.from("watches").select("product_id");
  const ids = [...new Set((watched ?? []).map((w) => w.product_id as string))];
  if (!ids.length) return 0;
  const cutoff = new Date(now - STALE_AFTER_DAYS * 86_400_000).toISOString();
  const { data: products } = await db
    .from("products")
    .select("id, title, store, current_price, last_checked_at, fail_count")
    .in("id", ids)
    .in("store", EXTENSION_STORES)
    .lt("last_checked_at", cutoff)
    .lt("fail_count", UNAVAILABLE_AFTER);
  let sent = 0;
  for (const p of products ?? []) {
    const days = staleDays(p.store as Store, p.last_checked_at as string, now);
    if (days === null) continue;
    await db
      .from("products")
      .update({ fail_count: UNAVAILABLE_AFTER, last_error: `Eklentiden ${days} gündür fiyat gelmedi.` })
      .eq("id", p.id);
    sent += await notifyUnavailable(db, p.id, p.title, Number(p.current_price ?? 0), days).catch((e) => {
      console.error("[stale] bildirim", e);
      return 0;
    });
  }
  return sent;
}
