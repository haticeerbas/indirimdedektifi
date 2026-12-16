import "server-only";
import { saveScrape, loadSnapshots } from "../collector";
import { createAdminClient } from "../supabase/admin";
import { createUserClient } from "../supabase/server";
import type { Product, Verdict, Watch } from "../types";
import type { AlertRow, AnalysisRow, ProductWithAnalysis, Repo, WatchWithProduct } from "./types";
import { cleanProductTitle } from "../title";

/* eslint-disable @typescript-eslint/no-explicit-any */
const num = (v: any) => (v === null || v === undefined ? null : Number(v));

function toProduct(r: any): Product {
  return {
    id: r.id,
    store: r.store,
    externalId: r.external_id,
    url: r.url,
    title: cleanProductTitle(r.title),
    brand: r.brand,
    imageUrl: r.image_url,
    category: r.category,
    currentPrice: Number(r.current_price),
    listPrice: num(r.list_price),
    currency: r.currency,
    inStock: r.in_stock,
    lastCheckedAt: r.last_checked_at,
    createdAt: r.created_at,
    matchGroup: r.match_group,
  };
}

function toAnalysis(r: any): AnalysisRow | null {
  if (!r) return null;
  return {
    productId: r.product_id,
    verdict: r.verdict as Verdict,
    claimedPct: num(r.claimed_pct),
    realPct: num(r.real_pct),
    referencePrice: num(r.reference_price),
    priceHike: r.price_hike,
    summary: r.summary,
    updatedAt: r.updated_at,
  };
}

function toWatch(r: any): Watch {
  return {
    id: r.id,
    userId: r.user_id,
    productId: r.product_id,
    targetPrice: num(r.target_price),
    notifyOnDrop: r.notify_on_drop,
    notifyOnFake: r.notify_on_fake,
    lastNotifiedPrice: num(r.last_notified_price),
    createdAt: r.created_at,
  };
}

const withAnalysis = (r: any): ProductWithAnalysis => ({
  ...toProduct(r),
  analysis: toAnalysis(Array.isArray(r.analyses) ? r.analyses[0] : r.analyses),
});

export const supabaseRepo: Repo = {
  async stats() {
    const db = createAdminClient();
    const [p, s, a, l] = await Promise.all([
      db.from("products").select("id", { count: "exact", head: true }),
      db.from("price_snapshots").select("id", { count: "exact", head: true }),
      db.from("analyses").select("verdict").in("verdict", ["genuine", "inflated", "fake"]),
      db.from("products").select("last_checked_at").order("last_checked_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const rows = a.data ?? [];
    return {
      products: p.count ?? 0,
      snapshots: s.count ?? 0,
      claims: rows.length,
      misleading: rows.filter((r) => r.verdict !== "genuine").length,
      lastCheckedAt: (l.data?.last_checked_at as string | undefined) ?? null,
    };
  },

  async analysesWithProducts() {
    const db = createAdminClient();
    const { data, error } = await db.from("products").select("*, analyses(*)").limit(5000);
    if (error) throw error;
    return (data ?? []).map(withAnalysis);
  },

  async getProduct(id) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const db = createAdminClient();
    const { data } = await db.from("products").select("*").eq("id", id).maybeSingle();
    if (!data) return null;
    const product = toProduct(data);
    const snapshots = await loadSnapshots(db, id, 365);
    let matches: Product[] = [];
    if (product.matchGroup) {
      const { data: m } = await db.from("products").select("*").eq("match_group", product.matchGroup).neq("id", id);
      matches = (m ?? []).map(toProduct);
    }
    return { product, snapshots, matches };
  },

  async findByExternal(store, externalId) {
    const db = createAdminClient();
    const { data } = await db.from("products").select("*").eq("store", store).eq("external_id", externalId).maybeSingle();
    return data ? toProduct(data) : null;
  },

  // Aşağıdakiler kullanıcı oturumuyla çalışır: RLS yalnızca kendi kayıtlarına izin verir.
  async listWatches(userId) {
    const db = await createUserClient();
    const { data, error } = await db
      .from("watches")
      .select("*, products(*, analyses(*))")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((w: any): WatchWithProduct => ({ ...toWatch(w), product: withAnalysis(w.products) }));
  },

  async getWatch(userId, productId) {
    const db = await createUserClient();
    const { data } = await db.from("watches").select("*").eq("user_id", userId).eq("product_id", productId).maybeSingle();
    return data ? toWatch(data) : null;
  },

  async listAlerts(userId, limit = 20) {
    const db = await createUserClient();
    const { data } = await db
      .from("alerts")
      .select("id, kind, message, email_status, created_at, product_id, products(title)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    return (data ?? []).map(
      (a: any): AlertRow => ({
        id: String(a.id),
        kind: a.kind,
        message: a.message,
        emailStatus: a.email_status ?? null,
        createdAt: a.created_at,
        productId: a.product_id,
        productTitle: a.products?.title ? cleanProductTitle(a.products.title) : "",
      }),
    );
  },

  async trackProduct(userId, scraped) {
    const res = await saveScrape(createAdminClient(), scraped);
    const db = await createUserClient();
    const { error } = await db
      .from("watches")
      .upsert({ user_id: userId, product_id: res.productId }, { onConflict: "user_id,product_id", ignoreDuplicates: true });
    if (error) throw error;
    return { productId: res.productId };
  },

  async updateWatch(userId, productId, patch) {
    const db = await createUserClient();
    const row: Record<string, unknown> = {};
    if (patch.targetPrice !== undefined) row.target_price = patch.targetPrice;
    if (patch.notifyOnDrop !== undefined) row.notify_on_drop = patch.notifyOnDrop;
    if (patch.notifyOnFake !== undefined) row.notify_on_fake = patch.notifyOnFake;
    const { error } = await db.from("watches").update(row).eq("user_id", userId).eq("product_id", productId);
    if (error) throw error;
  },

  async untrack(userId, productId) {
    const db = await createUserClient();
    const { error } = await db.from("watches").delete().eq("user_id", userId).eq("product_id", productId);
    if (error) throw error;
  },
};
