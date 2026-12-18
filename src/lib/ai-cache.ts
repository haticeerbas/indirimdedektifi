import "server-only";
import { after } from "next/server";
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

/**
 * Gemini bazen bir dakikayı aşkın sürede yazıyor. Kullanıcı beklemesin ve sunucu işlevi
 * zaman aşımına uğrayıp sayfa "yüklenemedi" hatası vermesin diye en fazla `ms` beklenir;
 * yetişmezse şablon metin döner, üretim arka planda sürer ve önbelleğe yazılır
 * (bir sonraki açılışta yapay zekâ metni gelir).
 */
export async function cachedOrTemplate(
  productId: string,
  kind: string,
  key: string,
  produce: () => Promise<{ text: string; byAi: boolean }>,
  template: () => string,
  ms = 15000,
): Promise<{ text: string; byAi: boolean; pending?: boolean }> {
  const job = cached(productId, kind, key, produce);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  const out = await Promise.race([job.catch(() => null), late]);
  clearTimeout(timer);
  if (out) return out;
  after(() => job.then(() => undefined, () => undefined));
  return { text: template(), byAi: false, pending: true };
}
