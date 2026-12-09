import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { env, isDemoMode } from "@/lib/env";
import { createUserClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Giriş yap" };

async function sendLink(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim();
  const ekle = String(formData.get("ekle") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect("/giris?hata=eposta");
  const next = ekle ? `/panel?ekle=${encodeURIComponent(ekle)}` : "/panel";
  const supabase = await createUserClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${env.siteUrl}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) {
    // Supabase'in hata koduna göre kullanıcıya doğru sebebi gösterelim.
    console.error("[giris] signInWithOtp hatası:", error.code, error.status, error.message);
    const code = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
    const hata = code.includes("not_authorized") || code.includes("not authorized")
      ? "yetkisiz"
      : code.includes("rate_limit") || code.includes("rate limit") || error.status === 429
        ? "sinir"
        : "gonderim";
    redirect(`/giris?hata=${hata}`);
  }
  redirect(`/giris?gonderildi=${encodeURIComponent(email)}`);
}

const ERRORS: Record<string, string> = {
  eposta: "Geçerli bir e-posta adresi yazın.",
  gonderim: "Giriş bağlantısı gönderilemedi. Birkaç dakika sonra tekrar deneyin.",
  sinir:
    "Şu an çok fazla giriş e-postası gönderildi; ücretsiz e-posta servisinin saatlik sınırı doldu. Lütfen bir saat sonra tekrar deneyin.",
  yetkisiz:
    "Bu proje deneme aşamasında olduğu için giriş e-postaları şimdilik yalnızca ekip üyelerinin adreslerine gönderilebiliyor.",
  baglanti: "Giriş bağlantısının süresi dolmuş ya da daha önce kullanılmış. Yeni bir bağlantı isteyin.",
};

export default async function LoginPage({ searchParams }: PageProps<"/giris">) {
  const sp = await searchParams;
  if (isDemoMode) redirect(typeof sp.ekle === "string" ? `/panel?ekle=${encodeURIComponent(sp.ekle)}` : "/panel");
  const sent = typeof sp.gonderildi === "string" ? sp.gonderildi : null;
  const error = typeof sp.hata === "string" ? ERRORS[sp.hata] : null;

  return (
    <div className="mx-auto max-w-md px-5 pt-16">
      <h1 className="text-3xl font-bold">Giriş yap</h1>
      {sent ? (
        <div className="mt-6 rounded-2xl bg-surface border border-line p-6">
          <p className="font-semibold">Giriş bağlantısını gönderdik.</p>
          <p className="text-ink-2 mt-2">
            <span className="font-medium">{sent}</span> adresine gelen e-postadaki bağlantıya tıklayın. Gelen kutusunda yoksa spam klasörüne
            bakın.
          </p>
        </div>
      ) : (
        <>
          <p className="text-ink-2 mt-3">Şifre yok. E-posta adresinize tek kullanımlık bir giriş bağlantısı göndereceğiz; fiyat bildirimleri de bu adrese gelecek.</p>
          <form action={sendLink} className="mt-8 space-y-3">
            <input type="hidden" name="ekle" value={typeof sp.ekle === "string" ? sp.ekle : ""} />
            <label htmlFor="email" className="block text-sm font-medium">
              E-posta adresi
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              className="w-full h-12 rounded-xl border border-line bg-surface px-4 focus:border-ink focus:outline-none"
            />
            {error ? (
              <p role="alert" className="text-sm text-fake">
                {error}
              </p>
            ) : null}
            <button className="w-full h-12 rounded-xl bg-ink text-white font-semibold hover:bg-ink-2">Giriş bağlantısı gönder</button>
          </form>
        </>
      )}
    </div>
  );
}
