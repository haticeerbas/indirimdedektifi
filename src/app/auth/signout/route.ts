import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/env";
import { createUserClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  if (!isDemoMode) {
    const supabase = await createUserClient();
    await supabase.auth.signOut();
  }
  return NextResponse.redirect(new URL("/", req.url), { status: 303 });
}
