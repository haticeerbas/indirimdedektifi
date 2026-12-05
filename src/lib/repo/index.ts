import "server-only";
import { isDemoMode } from "../env";
import { demoRepo, DEMO_USER_ID } from "./demo";
import { supabaseRepo } from "./supabase";
import { getUser } from "../supabase/server";

export const repo = isDemoMode ? demoRepo : supabaseRepo;

export interface CurrentUser {
  id: string;
  email: string | null;
  isDemo: boolean;
}

/** Oturumdaki kullanıcı. Demo modunda herkes "demo kullanıcı"dır. */
export async function currentUser(): Promise<CurrentUser | null> {
  if (isDemoMode) return { id: DEMO_USER_ID, email: "demo@indirimdedektifi.local", isDemo: true };
  const u = await getUser();
  return u ? { id: u.id, email: u.email ?? null, isDemo: false } : null;
}
