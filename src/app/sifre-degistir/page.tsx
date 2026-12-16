import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/env";
import { NICK_MAX, NICK_MIN, PASSWORD_MIN, nicknameToEmail, normalizeNickname, passwordChangeError } from "@/lib/nickname";
import { createUserClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Şifre değiştir" };

/** Kullanıcı adı + mevcut şifre doğrulanır, ardından yeni şifre kaydedilir. */
async function changePassword(formData: FormData) {
  "use server";
  const nick = normalizeNickname(String(formData.get("kullanici") ?? ""));
  const current = String(formData.get("mevcut") ?? "");
  const next = String(formData.get("yeni") ?? "");
  const repeat = String(formData.get("tekrar") ?? "");
  if (!nick) redirect("/sifre-degistir?hata=kullanici");
  const invalid = passwordChangeError(current, next, repeat);
  if (invalid) redirect(`/sifre-degistir?hata=${invalid}`);

  const supabase = await createUserClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email: nicknameToEmail(nick!), password: current });
  if (signInError) {
    console.error("[sifre] doğrulama hatası:", signInError.code, signInError.status, signInError.message);
    redirect("/sifre-degistir?hata=yanlis");
  }
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) {
    console.error("[sifre] güncelleme hatası:", error.code, error.status, error.message);
    const code = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
    redirect(`/sifre-degistir?hata=${code.includes("weak") ? "kisa" : "kayit"}`);
  }
  redirect("/sifre-degistir?tamam=1");
}

const ERRORS: Record<string, string> = {
  kullanici: `Kullanıcı adı ${NICK_MIN}–${NICK_MAX} karakter olmalı; harf, rakam, nokta, tire ve alt çizgi kullanılabilir.`,
  eksik: "Tüm alanları doldurun.",
  kisa: `Yeni şifre en az ${PASSWORD_MIN} karakter olmalı.`,
  eslesmiyor: "Yeni şifre ile tekrarı aynı değil.",
  ayni: "Yeni şifre mevcut şifreyle aynı olamaz.",
  yanlis: "Kullanıcı adı ya da mevcut şifre yanlış.",
  kayit: "Şifre değiştirilemedi. Birkaç dakika sonra tekrar deneyin.",
};

const INPUT = "w-full h-12 rounded-xl border border-line bg-surface px-4 focus:border-ink focus:outline-none";

export default async function ChangePasswordPage({ searchParams }: PageProps<"/sifre-degistir">) {
  const sp = await searchParams;
  if (isDemoMode) redirect("/panel");
  const done = sp.tamam === "1";
  const error = typeof sp.hata === "string" ? (ERRORS[sp.hata] ?? null) : null;

  return (
    <div className="mx-auto max-w-md px-5 pt-16">
      <h1 className="text-3xl font-bold">Şifre değiştir</h1>
      {done ? (
        <div className="mt-6 rounded-2xl bg-surface border border-line p-6">
          <p className="font-semibold">Şifreniz değiştirildi.</p>
          <p className="text-ink-2 mt-2">Bundan sonra yeni şifrenizle giriş yapın.</p>
          <Link href="/panel" className="inline-block mt-4 font-semibold underline underline-offset-4">
            Takiplerime git
          </Link>
        </div>
      ) : (
        <>
          <p className="text-ink-2 mt-3">Kullanıcı adıyla açılan hesaplar içindir. Kullanıcı adınızı ve mevcut şifrenizi girip yeni şifrenizi belirleyin.</p>
          <form action={changePassword} className="mt-8 space-y-3">
            <label htmlFor="kullanici" className="block text-sm font-medium">
              Kullanıcı adı
            </label>
            <input id="kullanici" name="kullanici" required minLength={NICK_MIN} maxLength={NICK_MAX} autoComplete="username" autoCapitalize="none" className={INPUT} />
            <label htmlFor="mevcut" className="block text-sm font-medium">
              Mevcut şifre
            </label>
            <input id="mevcut" name="mevcut" type="password" required autoComplete="current-password" className={INPUT} />
            <label htmlFor="yeni" className="block text-sm font-medium">
              Yeni şifre <span className="text-muted font-normal">(en az {PASSWORD_MIN} karakter)</span>
            </label>
            <input id="yeni" name="yeni" type="password" required minLength={PASSWORD_MIN} autoComplete="new-password" className={INPUT} />
            <label htmlFor="tekrar" className="block text-sm font-medium">
              Yeni şifre (tekrar)
            </label>
            <input id="tekrar" name="tekrar" type="password" required minLength={PASSWORD_MIN} autoComplete="new-password" className={INPUT} />
            {error ? (
              <p role="alert" className="text-sm text-fake">
                {error}
              </p>
            ) : null}
            <button className="w-full h-12 rounded-xl bg-ink text-white font-semibold hover:bg-ink-2">Şifreyi değiştir</button>
          </form>
          <p className="text-sm text-muted mt-6">
            Şifrenizi unuttuysanız: hesaplara e-posta bağlı olmadığı için şifre sıfırlanamaz. Giriş sayfasından birkaç saniyede yeni bir hesap açabilirsiniz.
          </p>
        </>
      )}
    </div>
  );
}
