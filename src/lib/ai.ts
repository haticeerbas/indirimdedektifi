import { GoogleGenAI } from "@google/genai";
import type { DiscountAnalysis } from "./detector";
import { env } from "./env";
import type { Forecast } from "./forecast";
import { formatPct, formatTL } from "./price";
import type { Product } from "./types";
import { STORE_LABELS, VERDICT_LABELS } from "./types";

/**
 * YAPAY ZEKÂ KATMANI (Google Gemini)
 *
 * Tasarım kararı: Sayısal kararı (sahte/gerçek) yapay zekâ VERMEZ; onu
 * test edilebilir, deterministik detector.ts verir. Yapay zekâ yalnızca
 *  - kararı sade Türkçeyle açıklar,
 *  - resmi şikâyet dilekçesi taslağı yazar,
 *  - farklı mağazalardaki ürün adlarının aynı ürün olup olmadığını doğrular.
 * Böylece "halüsinasyon" bir fiyat kararını asla değiştiremez.
 * API anahtarı yoksa her fonksiyon şablon metne düşer, site çalışmaya devam eder.
 */

let client: GoogleGenAI | null = null;
function ai(): GoogleGenAI | null {
  if (!env.geminiApiKey) return null;
  client ??= new GoogleGenAI({ apiKey: env.geminiApiKey });
  return client;
}

export const aiEnabled = () => Boolean(env.geminiApiKey);

// Kota dolunca (HTTP 429) bir süre Gemini'ye hiç sorulmaz: kota boşa harcanmaz, sayfalar
// şablonla hemen açılır. Süre, sunucu örneği başına tutulur.
const COOLDOWN_MS = 10 * 60 * 1000;
let pausedUntil = 0;

async function generate(system: string, prompt: string, temperature = 0.4): Promise<string | null> {
  const c = ai();
  if (!c) return null;
  if (Date.now() < pausedUntil) return null;
  try {
    const res = await c.models.generateContent({
      model: env.geminiModel,
      contents: prompt,
      config: {
        systemInstruction: system,
        temperature,
        // Düşünen modellerde düşünme jetonları da bu sınırdan düşer; kısa metne yer kalsın.
        maxOutputTokens: 4096,
      },
    });
    // Model yine de Markdown işareti koyarsa düz metne çevir: kutuda yıldız görünmesin.
    const text = res.text
      ?.replace(/\*\*(.+?)\*\*/g, "$1")
      .replace(/^#+\s*/gm, "")
      .replace(/ {2,}$/gm, "")
      .trim();
    if (!text) console.error("[ai] Gemini boş yanıt döndü:", res.candidates?.[0]?.finishReason);
    return text || null;
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status === 429 || /RESOURCE_EXHAUSTED|"code":\s*429/.test(String((err as Error)?.message ?? err))) {
      pausedUntil = Date.now() + COOLDOWN_MS;
      console.warn("[ai] Gemini kotası doldu; 10 dakika şablon metin kullanılacak.");
      return null;
    }
    console.error("[ai] Gemini hatası:", err);
    return null;
  }
}

const SYSTEM_BASE = `Sen "İndirim Dedektifi" adlı tüketici koruma uygulamasının asistanısın.
Kurallar:
- Yalnızca sana verilen sayısal verileri kullan; asla fiyat, tarih veya oran uydurma.
- Mağazayı suçlayan kesin ifadeler kullanma ("dolandırıcı", "hile yaptı" gibi). Bunun yerine
  "ilan edilen indirim kayıtlı fiyat geçmişimizle uyuşmuyor" gibi ölçülü ifadeler kullan.
- Yasal süre 10 gündür (1 Ağustos 2026'dan beri). "30 gün" ifadesini asla kullanma.
- Tutar ve yüzdeleri veride yazıldığı gibi kullan (₺1.699,95, %7). Tutarlara ek getirmen gerekirse
  "₺1.995 fiyatına" ya da "fiyatı ₺1.995 olan" gibi ek gerektirmeyen yapılar kullan.
- Türkçe, sade ve kısa yaz. Düz metin yaz: Markdown kullanma (**, #, madde imi yok).`;

const trDate = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" }) : null);
const tl = (n: number | null | undefined) => (n == null ? null : formatTL(n));

function facts(product: Product, a: DiscountAnalysis, f?: Forecast) {
  return JSON.stringify(
    {
      urun: product.title,
      magaza: STORE_LABELS[product.store],
      karar: VERDICT_LABELS[a.verdict],
      guncel_fiyat: tl(a.price),
      ustu_cizili_fiyat: tl(a.listPrice),
      iddia_edilen_indirim: a.claimedPct === null ? null : formatPct(a.claimedPct),
      yasal_referans_fiyat_indirimden_once_son10gun_en_dusuk: tl(a.referencePrice),
      referans_tarihi: trDate(a.referenceAt),
      gercek_indirim: a.realPct === null ? null : formatPct(Math.max(0, a.realPct)),
      indirim_baslangici: trDate(a.discountStartedAt),
      once_zam_yapildi: a.priceHike ? { eski: tl(a.priceHike.fromPrice), zamli: tl(a.priceHike.toPrice) } : null,
      ustu_cizili_fiyat_hic_uygulanmadi: a.listPriceNeverCharged,
      veri_gun_sayisi: a.coverageDays,
      tahmin: f
        ? {
            oneri: f.action === "al" ? "şimdi almak mantıklı" : f.action === "bekle" ? "beklemek daha iyi" : "net bir sinyal yok",
            guven_yuzde: Math.round(f.confidence * 100),
            gerekceler: f.reasons,
          }
        : undefined,
    },
    null,
    1,
  );
}

/** Ürün sayfasındaki "Dedektifin notu" metni. */
export async function explainAnalysis(product: Product, a: DiscountAnalysis, f: Forecast): Promise<{ text: string; byAi: boolean }> {
  const out = await generate(
    SYSTEM_BASE,
    `Aşağıdaki analiz verisini bir tüketiciye 3-4 cümleyle açıkla. Önce indirimin gerçek olup olmadığını,
sonra bunun nedenini, en sonda da "tahmin.oneri" alanındaki öneriyi değiştirmeden, gerekçeleriyle söyle.
Öneri "net bir sinyal yok" ise almayı ya da beklemeyi tavsiye etme; bunu açıkça söyle.
Veri:\n${facts(product, a, f)}`,
  );
  if (out) return { text: out, byAi: true };
  return { text: explainTemplate(a, f), byAi: false };
}

/** Gemini yokken ya da geç kalınca gösterilen not. */
export function explainTemplate(a: DiscountAnalysis, f: Forecast): string {
  const advice =
    f.action === "al" ? "Fiyat geçmişine göre şu an iyi bir alım zamanı." : f.action === "bekle" ? "Fiyat geçmişine göre beklemek daha mantıklı görünüyor." : "Net bir alım sinyali yok.";
  return `${a.summary} ${advice}`;
}

/** Ticaret Bakanlığı'na iletilebilecek şikâyet dilekçesi taslağı. */
export async function complaintDraft(product: Product, a: DiscountAnalysis): Promise<{ text: string; byAi: boolean }> {
  const out = await generate(
    SYSTEM_BASE,
    `Aşağıdaki veriye dayanarak, tüketicinin T.C. Ticaret Bakanlığı'na iletebileceği resmi ve kısa bir şikâyet
dilekçesi taslağı yaz. Hitap tam olarak şu iki satır olsun: "T.C. TİCARET BAKANLIĞI" ve
"Tüketicinin Korunması ve Piyasa Gözetimi Genel Müdürlüğü'ne". Fiyat ve tarihleri veride yazıldığı biçimde kullan. Dilekçede: ürün ve bağlantı, ilan edilen indirim, kayıtlı fiyat geçmişine göre indirimden önceki son 10 günün
en düşük fiyatı ve tarihi, Ticari Reklam ve Haksız Ticari Uygulamalar Yönetmeliği'nin 14/3 maddesindeki (1 Ağustos 2026'da
yürürlüğe giren değişiklik) "indirimden önceki fiyat, indirimin başlangıç tarihinden önceki son 10 gün içinde uygulanan
en düşük fiyattır" kuralına atıf ve incelenme talebi olsun.
Ad, soyad, T.C. kimlik no gibi kişisel alanları [AD SOYAD] gibi köşeli parantezli yer tutucu bırak.
Bağlantı: ${product.url}
Veri:\n${facts(product, a)}`,
    0.3,
  );
  if (out) return { text: out, byAi: true };
  return { text: complaintTemplate(product, a), byAi: false };
}

export function complaintTemplate(product: Product, a: DiscountAnalysis): string {
  const today = new Date().toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" });
  return `T.C. TİCARET BAKANLIĞI
Tüketicinin Korunması ve Piyasa Gözetimi Genel Müdürlüğü'ne

Konu: İndirimli satış reklamında yanıltıcı indirim oranı hakkında

${STORE_LABELS[product.store]} üzerinde satılan "${product.title}" ürünü (${product.url}) için ${formatPct(a.claimedPct)} indirim ilan edilmekte ve üstü çizili fiyat ${formatTL(a.listPrice)} olarak gösterilmektedir.

Tuttuğum fiyat kayıtlarına göre aynı ürün, indirimin başladığı ${a.discountStartedAt ? new Date(a.discountStartedAt).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" }) : "—"} tarihinden önceki son 10 gün içinde ${a.referenceAt ? new Date(a.referenceAt).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" }) : "—"} tarihinde ${formatTL(a.referencePrice)} fiyatla satılmıştır. Güncel fiyat ${formatTL(a.price)} olup bu referansa göre gerçek indirim oranı ${formatPct(Math.max(0, a.realPct ?? 0))} düzeyindedir.

Ticari Reklam ve Haksız Ticari Uygulamalar Yönetmeliği'nin 1 Ağustos 2026'da yürürlüğe giren değişikliğiyle (madde 14/3) indirimden önceki fiyatın, indirimin başlangıç tarihinden önceki son 10 gün içinde uygulanan en düşük fiyat olması gerekmektedir. İlan edilen indirimin bu kurala uygunluğunun incelenmesini arz ederim.

Ek: Fiyat geçmişi grafiği

${today}
[AD SOYAD]
[İLETİŞİM BİLGİSİ]`;
}

/** İki ürün adının aynı ürünü (aynı model/kapasite/renk) anlatıp anlatmadığını sorar. */
export async function confirmSameProduct(a: string, b: string): Promise<boolean | null> {
  const out = await generate(
    "Sen bir e-ticaret ürün eşleştirme uzmanısın. Sadece EVET ya da HAYIR yanıtla.",
    `Bu iki ilan aynı ürünü mü (aynı marka, model, kapasite/boyut) satıyor? Renk farkı önemsiz.\n1) ${a}\n2) ${b}`,
    0,
  );
  if (!out) return null;
  return /^evet/i.test(out.trim());
}
