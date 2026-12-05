import { NextResponse } from "next/server";
import { createUserClient } from "@/lib/supabase/server";

/** E-postadaki giriş bağlantısı buraya döner; kod oturuma çevrilir. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const next = url.searchParams.get("next")?.startsWith("/") ? url.searchParams.get("next")! : "/panel";
  const supabase = await createUserClient();

  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" })).error;

  return NextResponse.redirect(new URL(ok ? next : "/giris?hata=baglanti", url.origin));
}
