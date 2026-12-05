import "server-only";
import { isDemoMode } from "./env";
import { createAdminClient } from "./supabase/admin";

const memory = new Map<string, string>();

/**
 * Yapay zekâ çıktısını ürün + tür + girdi özeti anahtarıyla önbelleğe alır.
 * Fiyat veya karar değişmedikçe API tekrar çağrılmaz (ücretsiz kota korunur).
 */
export async function cached(
  productId: string,
  kind: string,
  key: string,
  produce: () => Promise<{ text: string; byAi: boolean }>,
): Promise<{ text: string; byAi: boolean }> {
  const memKey = `${productId}:${kind}:${key}`;
  if (isDemoMode) {
    const hit = memory.get(memKey);
    if (hit) return JSON.parse(hit);
    const out = await produce();
    if (out.byAi) memory.set(memKey, JSON.stringify(out));
    return out;
  }
  const db = createAdminClient();
  const { data } = await db.from("ai_cache").select("cache_key, content").eq("product_id", productId).eq("kind", kind).maybeSingle();
  if (data && data.cache_key === key) return { text: data.content, byAi: true };
  const out = await produce();
  if (out.byAi) {
    await db.from("ai_cache").upsert({ product_id: productId, kind, cache_key: key, content: out.text, created_at: new Date().toISOString() });
  }
  return out;
}
