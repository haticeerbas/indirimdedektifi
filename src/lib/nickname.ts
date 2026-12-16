/**
 * KULLANICI ADIYLA GİRİŞ
 *
 * Ekip (Hatice, Arzu) e-postaya gelen bağlantıyla girer. Diğer kullanıcılar (hoca, arkadaşlar)
 * e-posta vermeden yalnızca kullanıcı adı ve şifreyle hesap açar. Supabase giriş için bir e-posta
 * alanı istediği için kullanıcı adı, projeye ait bir alt alan adında sahte bir adrese çevrilir.
 * Bu adreslere hiçbir zaman e-posta gönderilmez: bildirimler bu kullanıcılara yalnızca panelde görünür.
 */

/** Kullanıcı adı hesaplarının sahte e-posta alanı (projenin kendi alt alan adı). */
export const NICK_DOMAIN = "kullanici.indirimdedektifi.vercel.app";

export const NICK_MIN = 3;
export const NICK_MAX = 20;
export const PASSWORD_MIN = 8;

const TR: Record<string, string> = { ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u" };

/** Kullanıcı adını küçük harfe ve Türkçe karakterleri İngilizce karşılığına çevirir; geçersizse null. */
export function normalizeNickname(raw: string): string | null {
  const nick = raw
    .trim()
    .replace(/[çğıİöşü]/g, (c) => TR[c] ?? c)
    .replace(/[ÇĞÖŞÜ]/g, (c) => TR[c.toLocaleLowerCase("tr")] ?? c)
    .toLowerCase();
  if (nick.length < NICK_MIN || nick.length > NICK_MAX) return null;
  if (!/^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/.test(nick)) return null;
  if (/[._-]{2}/.test(nick)) return null;
  return nick;
}

export function nicknameToEmail(nick: string): string {
  return `${nick}@${NICK_DOMAIN}`;
}

/** Bu adres bir kullanıcı adı hesabına mı ait? (Bu adreslere e-posta gönderilmez.) */
export function isNicknameEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase().endsWith(`@${NICK_DOMAIN}`);
}

/** Panelde gösterilecek ad: kullanıcı adı hesabında kullanıcı adı, diğerlerinde e-posta. */
export function displayName(email: string | null | undefined): string {
  if (!email) return "";
  return isNicknameEmail(email) ? email.slice(0, email.indexOf("@")) : email;
}

/** Şifre değiştirme formunu denetler; sorun yoksa null, varsa hata kodunu döndürür. */
export function passwordChangeError(current: string, next: string, repeat: string): "eksik" | "kisa" | "eslesmiyor" | "ayni" | null {
  if (!current || !next || !repeat) return "eksik";
  if (next.length < PASSWORD_MIN) return "kisa";
  if (next !== repeat) return "eslesmiyor";
  if (next === current) return "ayni";
  return null;
}

/**
 * Kullanıcı adı telefon ya da T.C. kimlik numarası gibi görünüyor mu? (7 ve daha fazla ardışık rakam)
 * Kullanıcıların kişisel bilgi girmemesi için bu adlar kabul edilmez.
 */
export function looksPersonal(nick: string): boolean {
  return /\d{7,}/.test(nick);
}
