import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "../env";

/** Oturumdaki kullanıcı adına çalışan istemci (RLS kuralları uygulanır). */
export async function createUserClient() {
  const cookieStore = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Component içinde çerez yazılamaz; oturum yenileme proxy.ts'de yapılır.
        }
      },
    },
  });
}

/** Giriş yapmış kullanıcı (yoksa null). */
export async function getUser() {
  const supabase = await createUserClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}
