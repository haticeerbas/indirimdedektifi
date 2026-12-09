import { env } from "./env";
import { formatPct, formatTL } from "./price";

export type AlertKind = "price_drop" | "target_hit" | "fake_discount";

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
  }
}

function html(e: AlertEmail): string {
  const link = `${env.siteUrl}/urun/${e.productId}`;
  const color = e.kind === "fake_discount" ? "#B42318" : "#1E6B43";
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

/**
 * Brevo API ile gönderir. Ücretsiz planda alan adı gerekmez: BREVO_SENDER_EMAIL Brevo'da
 * doğrulanmış gönderici olmalıdır, alıcı herhangi bir adres olabilir (günde 300 e-posta).
 */
async function sendWithBrevo(e: AlertEmail): Promise<"sent" | "failed"> {
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.brevoApiKey, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        sender: { name: "İndirim Dedektifi", email: env.brevoSenderEmail },
        to: [{ email: e.to }],
        subject: alertSubject(e),
        htmlContent: html(e),
      }),
    });
    if (!res.ok) {
      console.error("[email] Brevo hatası:", res.status, await res.text());
      return "failed";
    }
    return "sent";
  } catch (err) {
    console.error("[email] Brevo ile gönderilemedi:", err);
    return "failed";
  }
}

/**
 * Bildirim e-postası gönderir. BREVO_API_KEY ve BREVO_SENDER_EMAIL tanımlıysa Brevo,
 * değilse Resend kullanılır (Resend, alan adı doğrulanmadan yalnızca hesap sahibine gönderir).
 * Hiçbiri yoksa sadece konsola yazar.
 */
export async function sendAlertEmail(e: AlertEmail): Promise<"sent" | "skipped" | "failed"> {
  if (env.brevoApiKey && env.brevoSenderEmail) return sendWithBrevo(e);
  if (!env.resendApiKey) {
    console.log(`[email] (e-posta anahtarı yok, gönderilmedi) ${e.to}: ${alertSubject(e)}`);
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
