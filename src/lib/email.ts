import { env } from "./env";
import { formatPct, formatTL } from "./price";
import { staleNotice } from "./stale";

export type AlertKind = "price_drop" | "target_hit" | "fake_discount" | "out_of_stock" | "back_in_stock" | "unavailable";

export interface AlertEmail {
  to: string;
  kind: AlertKind;
  productTitle: string;
  productId: string;
  price: number;
  previousPrice?: number | null;
  targetPrice?: number | null;
  claimedPct?: number | null;
  realPct?: number | null;
  summary?: string;
  /** "unavailable" bildirimi eklentiden uzun süre fiyat gelmediği için verildiyse gün sayısı. */
  staleDays?: number;
}

export function alertSubject(e: AlertEmail): string {
  const short = e.productTitle.length > 60 ? e.productTitle.slice(0, 57) + "…" : e.productTitle;
  switch (e.kind) {
    case "target_hit":
      return `Hedef fiyata ulaştı: ${short} — ${formatTL(e.price)}`;
    case "price_drop":
      return `Fiyat düştü: ${short} — ${formatTL(e.price)}`;
    case "fake_discount":
      return `Dikkat, yanıltıcı indirim: ${short}`;
    case "out_of_stock":
      return `Stokta kalmadı: ${short}`;
    case "back_in_stock":
      return `Yeniden stokta: ${short} — ${formatTL(e.price)}`;
    case "unavailable":
      return e.staleDays ? `Güncel fiyat alınamıyor: ${short}` : `Ürün bulunamıyor: ${short}`;
  }
}

export function alertMessage(e: AlertEmail): string {
  switch (e.kind) {
    case "target_hit":
      return `Fiyat ${formatTL(e.price)} oldu; belirlediğiniz hedef ${formatTL(e.targetPrice)} idi.`;
    case "price_drop":
      return `Fiyat ${formatTL(e.previousPrice)} → ${formatTL(e.price)} düştü.`;
    case "fake_discount":
      return e.summary ?? `Mağaza ${formatPct(e.claimedPct)} indirim gösteriyor; gerçek indirim ${formatPct(Math.max(0, e.realPct ?? 0))}.`;
    case "out_of_stock":
      return "Ürün şu an stokta yok. Yeniden stoğa girdiğinde size haber vereceğiz.";
    case "back_in_stock":
      return `Ürün yeniden satışta. Güncel fiyat ${formatTL(e.price)}.`;
    case "unavailable":
      if (e.staleDays) return `${staleNotice(e.staleDays)} Takibi panelden bırakabilirsiniz.`;
      return "Ürün sayfasına art arda ulaşılamadı; ürün mağazadan kaldırılmış olabilir. Takibi panelden bırakabilirsiniz.";
  }
}

function html(e: AlertEmail): string {
  const link = `${env.siteUrl}/urun/${e.productId}`;
  const color = e.kind === "fake_discount" ? "#B42318" : e.kind === "out_of_stock" || e.kind === "unavailable" ? "#B54708" : "#1E6B43";
  return `<!doctype html><html lang="tr"><body style="margin:0;background:#EEF1F5;font-family:Arial,sans-serif;color:#14213D">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;padding:28px">
<tr><td style="font-size:14px;color:#5B6478">İndirim Dedektifi</td></tr>
<tr><td style="padding-top:12px;font-size:20px;font-weight:bold;color:${color}">${alertSubject(e).split(":")[0]}</td></tr>
<tr><td style="padding-top:8px;font-size:16px">${escapeHtml(e.productTitle)}</td></tr>
<tr><td style="padding-top:16px;font-size:15px;line-height:1.5">${escapeHtml(alertMessage(e))}</td></tr>
<tr><td style="padding-top:24px"><a href="${link}" style="background:#14213D;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;font-size:15px">Fiyat geçmişini gör</a></td></tr>
<tr><td style="padding-top:24px;font-size:12px;color:#8A93A6">Bu e-postayı, bu ürünü takibe aldığınız için aldınız. Bildirim ayarlarını ürün sayfasından değiştirebilirsiniz.</td></tr>
</table></td></tr></table></body></html>`;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Resend API ile e-posta gönderir. Anahtar yoksa sadece konsola yazar. */
export async function sendAlertEmail(e: AlertEmail): Promise<"sent" | "skipped" | "failed"> {
  if (!env.resendApiKey) {
    console.log(`[email] (RESEND_API_KEY yok, gönderilmedi) ${e.to}: ${alertSubject(e)}`);
    return "skipped";
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.resendApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.alertFrom, to: [e.to], subject: alertSubject(e), html: html(e) }),
    });
    if (!res.ok) {
      console.error("[email] Resend hatası:", res.status, await res.text());
      return "failed";
    }
    return "sent";
  } catch (err) {
    console.error("[email] gönderilemedi:", err);
    return "failed";
  }
}
