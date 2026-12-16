import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { env, isDemoMode } from "@/lib/env";
import { NICK_MAX, NICK_MIN, PASSWORD_MIN, looksPersonal, normalizeNickname, nicknameToEmail } from "@/lib/nickname";
import { createUserClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Giriş yap" };

async function sendLink(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim();
  const ekle = String(formData.get("ekle") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect("/giris?hata=eposta#ekip");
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
    redirect(`/giris?hata=${hata}#ekip`);
  }
  redirect(`/giris?gonderildi=${encodeURIComponent(email)}`);
}

/** Kullanıcı adı + şifre ile giriş ya da kayıt (e-posta istenmez; bildirimler panelde görünür). */
async function nicknameAuth(formData: FormData) {
  "use server";
  const mode = formData.get("mod") === "kayit" ? "kayit" : "giris";
  const nick = normalizeNickname(String(formData.get("kullanici") ?? ""));
  const password = String(formData.get("sifre") ?? "");
  const ekle = String(formData.get("ekle") ?? "");
  const back = (hata: string) => redirect(`/giris?hata=${hata}${ekle ? `&ekle=${encodeURIComponent(ekle)}` : ""}#kullanici-adi`);
  if (!nick) back("kullanici");
  if (mode === "kayit" && looksPersonal(nick!)) back("kisisel");
  if (password.length < PASSWORD_MIN) back("sifre");
  if (mode === "kayit" && formData.get("onay") !== "evet") back("onay");

  const supabase = await createUserClient();
  const email = nicknameToEmail(nick!);
  if (mode === "kayit") {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { nickname: nick } } });
    if (error) {
      console.error("[giris] signUp hatası:", error.code, error.status, error.message);
      const code = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
      back(code.includes("already") || code.includes("exists") ? "alinmis" : code.includes("weak") ? "sifre" : code.includes("disabled") ? "kayit_kapali" : "kayit");
    }
    // Supabase'te e-posta onayı açıksa oturum açılmaz: ayarın kapatılması gerekir
    if (!data.session) back("onay_ayari");
  } else {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      console.error("[giris] signInWithPassword hatası:", error.code, error.status, error.message);
      back("yanlis");
    }
  }
  redirect(ekle ? `/panel?ekle=${encodeURIComponent(ekle)}` : "/panel");
}

const ERRORS: Record<string, string> = {
  kullanici: `Kullanıcı adı ${NICK_MIN}–${NICK_MAX} karakter olmalı; harf, rakam, nokta, tire ve alt çizgi kullanılabilir.`,
  sifre: `Şifre en az ${PASSWORD_MIN} karakter olmalı.`,
  kisisel: "Kullanıcı adında telefon ya da kimlik numarası gibi uzun rakam dizileri kullanılamaz. Bir takma ad seçin.",
  onay: "Kayıt olmak için bilgilendirme metnini onaylayın.",
  alinmis: "Bu kullanıcı adı alınmış. Başka bir ad deneyin ya da giriş yapın.",
  yanlis: "Kullanıcı adı ya da şifre yanlış.",
  kayit: "Hesap açılamadı. Birkaç dakika sonra tekrar deneyin.",
  kayit_kapali: "Yeni kayıtlar şu an kapalı.",
  onay_ayari: "Hesap açıldı ama oturum başlatılamadı: sitenin e-posta onayı ayarı kapatılmalı. Lütfen ekibe haber verin.",
  eposta: "Geçerli bir e-posta adresi yazın.",
  gonderim: "Giriş bağlantısı gönderilemedi. Birkaç dakika sonra tekrar deneyin.",
  sinir:
    "Şu an çok fazla giriş e-postası gönderildi; ücretsiz e-posta servisinin saatlik sınırı doldu. Lütfen bir saat sonra tekrar deneyin.",
  yetkisiz:
    "Bu adres bir ekip üyesine ait değil; giriş bağlantısı yalnızca ekip üyelerine gönderilebiliyor. Yukarıdaki kullanıcı adıyla giriş bölümünü kullanın.",
  baglanti: "Giriş bağlantısının süresi dolmuş ya da daha önce kullanılmış. Yeni bir bağlantı isteyin.",
};

const NICK_ERRORS = new Set(["kullanici", "kisisel", "sifre", "onay", "alinmis", "yanlis", "kayit", "kayit_kapali", "onay_ayari"]);

export default async function LoginPage({ searchParams }: PageProps<"/giris">) {
  const sp = await searchParams;
  if (isDemoMode) redirect(typeof sp.ekle === "string" ? `/panel?ekle=${encodeURIComponent(sp.ekle)}` : "/panel");
  const sent = typeof sp.gonderildi === "string" ? sp.gonderildi : null;
  const deleted = sp.silindi === "1";
  const hata = typeof sp.hata === "string" ? sp.hata : "";
  const nickError = NICK_ERRORS.has(hata) ? ERRORS[hata] : null;
  const error = !nickError && hata ? (ERRORS[hata] ?? null) : null;

  return (
    <div className="mx-auto max-w-md px-5 pt-16">
      <h1 className="text-3xl font-bold">Giriş yap</h1>
      {deleted ? (
        <p role="status" className="mt-4 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
          Hesabınız, takipleriniz ve bildirimleriniz silindi.
        </p>
      ) : null}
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
          <p className="text-ink-2 mt-3">Kullanıcı adınızla giriş yapın ya da birkaç saniyede yeni hesap açın.</p>
          <section id="kullanici-adi" className="mt-8">
            <h2 className="text-xl font-bold">Kullanıcı adıyla giriş</h2>
            <p className="text-ink-2 mt-2 text-sm">
              Herkes bu bölümden giriş yapabilir. Hesabınız yoksa kullanıcı adı ve şifre belirleyip &ldquo;Hesap aç&rdquo;a basın; e-posta
              istenmez. Bildirimleriniz panelde görünür.
            </p>
            <div role="note" className="mt-4 rounded-xl border border-inflated bg-inflated-bg px-4 py-3 text-sm text-inflated">
              <p className="font-semibold">KVKK uyarısı: Lütfen kişisel bilgi girmeyin.</p>
              <ul className="mt-1 list-disc pl-5 space-y-0.5">
                <li>Kullanıcı adı olarak bir takma ad seçin (ör. kirmizikalem42). Adınızı, soyadınızı, e-posta adresinizi, telefon ya da T.C. kimlik numaranızı kullanmayın.</li>
                <li>Başka bir sitede (e-posta, banka, sosyal medya) kullandığınız şifreyi kullanmayın; bu siteye özel yeni bir şifre belirleyin.</li>
              </ul>
            </div>
            <form action={nicknameAuth} className="mt-5 space-y-3">
              <input type="hidden" name="ekle" value={typeof sp.ekle === "string" ? sp.ekle : ""} />
              <label htmlFor="kullanici" className="block text-sm font-medium">
                Kullanıcı adı
              </label>
              <input
                id="kullanici"
                name="kullanici"
                required
                minLength={NICK_MIN}
                maxLength={NICK_MAX}
                autoComplete="username"
                autoCapitalize="none"
                placeholder="Takma ad, ör. kirmizikalem42"
                className="w-full h-12 rounded-xl border border-line bg-surface px-4 focus:border-ink focus:outline-none"
              />
              <label htmlFor="sifre" className="block text-sm font-medium">
                Şifre <span className="text-muted font-normal">(en az {PASSWORD_MIN} karakter)</span>
              </label>
              <input
                id="sifre"
                name="sifre"
                type="password"
                required
                minLength={PASSWORD_MIN}
                autoComplete="current-password"
                className="w-full h-12 rounded-xl border border-line bg-surface px-4 focus:border-ink focus:outline-none"
              />
              <label className="flex items-start gap-2 text-sm text-ink-2">
                <input type="checkbox" name="onay" value="evet" className="mt-1" />
                <span>
                  <span className="font-medium text-ink">Yeni hesap açıyorsam:</span> Yalnızca kullanıcı adım, şifremin
                  şifrelenmiş hâli ve takip ettiğim ürünler, giriş ve bildirim amacıyla Almanya&apos;daki (Frankfurt) sunucularda saklanır; e-posta
                  ya da başka bir kişisel bilgi istenmez. Kullanıcı adımda ve şifremde kişisel bilgi kullanmadım. Hesabımı istediğim zaman panelden silebilirim. Okudum, onaylıyorum.
                </span>
              </label>
              {nickError ? (
                <p role="alert" className="text-sm text-fake">
                  {nickError}
                </p>
              ) : null}
              <div className="grid grid-cols-2 gap-3">
                <button name="mod" value="giris" className="h-12 rounded-xl bg-ink text-white font-semibold hover:bg-ink-2">
                  Giriş yap
                </button>
                <button name="mod" value="kayit" className="h-12 rounded-xl border border-ink font-semibold hover:bg-surface">
                  Hesap aç
                </button>
              </div>
            </form>
            <p className="text-sm mt-4">
              <a href="/sifre-degistir" className="underline underline-offset-4 text-ink-2 hover:text-ink">
                Şifremi değiştirmek istiyorum
              </a>
            </p>
          </section>

          <section id="ekip" className="mt-14 border-t border-line pt-8">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold">Ekip girişi</h2>
              <span className="rounded-full bg-surface border border-line px-2.5 py-0.5 text-xs font-medium text-ink-2">Yalnızca ekip</span>
            </div>
            <p className="text-ink-2 mt-2 text-sm">
              Bu bölüm yalnızca ekip üyeleri (Hatice ERBAŞ, Arzu ALCA) içindir. E-posta adresine tek kullanımlık giriş bağlantısı gönderilir;
              ücretsiz e-posta servisi bu bağlantıyı yalnızca ekip üyelerinin adreslerine gönderebiliyor. Ekip dışındaysanız yukarıdaki
              kullanıcı adıyla giriş bölümünü kullanın.
            </p>
            <form action={sendLink} className="mt-5 space-y-3">
              <input type="hidden" name="ekle" value={typeof sp.ekle === "string" ? sp.ekle : ""} />
              <label htmlFor="email" className="block text-sm font-medium">
                Ekip üyesinin e-posta adresi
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
              <button className="w-full h-12 rounded-xl border border-ink font-semibold hover:bg-surface">Giriş bağlantısı gönder</button>
            </form>
          </section>
        </>
      )}
    </div>
  );
}
