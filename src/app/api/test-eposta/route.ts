import { env } from "@/lib/env";
import { sendAlertEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

/**
 * E-posta kurulumunu denemek için örnek bir bildirim gönderir.
 * Kullanım: /api/test-eposta?anahtar=<CRON_SECRET>&alici=ornek@eposta.com
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const secret = env.cronSecret.trim();
  const key = (req.headers.get("x-cron-secret") ?? url.searchParams.get("anahtar") ?? "").trim();
  if (!secret || key !== secret) {
    return Response.json({ error: "Yetkisiz." }, { status: 401 });
  }
  const to = (url.searchParams.get("alici") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return Response.json({ error: "Geçerli bir alici adresi girin: ?alici=ornek@eposta.com" }, { status: 400 });
  }
  const saglayici = env.brevoApiKey && env.brevoSenderEmail ? "brevo" : env.resendApiKey ? "resend" : "yok";
  const sonuc = await sendAlertEmail({
    to,
    kind: "fake_discount",
    productTitle: "Deneme ürünü (İndirim Dedektifi test e-postası)",
    productId: "deneme",
    price: 1999,
    claimedPct: 0.5,
    realPct: 0.03,
    summary: "Bu bir deneme e-postasıdır. Gelen kutunuza ulaştıysa bildirim kurulumu çalışıyor.",
  });
  return Response.json({ saglayici, sonuc, alici: to }, { status: sonuc === "sent" ? 200 : 502 });
}
