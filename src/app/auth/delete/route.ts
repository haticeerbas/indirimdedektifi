import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createUserClient } from "@/lib/supabase/server";

/**
 * Hesabı kalıcı olarak siler (KVKK m.11: verilerin silinmesini isteme hakkı).
 * Takipler ve bildirimler veritabanında kullanıcıya "on delete cascade" ile bağlı olduğu için onlarla birlikte silinir.
 * Ürünler ve fiyat kayıtları kişisel veri içermediği ve herkesin ortak verisi olduğu için kalır.
 */
export async function POST(req: Request) {
  const back = (path: string) => NextResponse.redirect(new URL(path, req.url), { status: 303 });
  if (isDemoMode) return back("/panel");

  const form = await req.formData();
  if (form.get("onay") !== "evet") return back("/panel?hata=silme_onay#hesap-sil");

  const supabase = await createUserClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return back("/giris");

  const { error } = await createAdminClient().auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[hesap] silinemedi:", error.code, error.status, error.message);
    return back("/panel?hata=silme#hesap-sil");
  }
  // Oturum çerezlerini temizle (kullanıcı artık yok; yalnızca yerel oturum kapatılır)
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  return back("/giris?silindi=1");
}
