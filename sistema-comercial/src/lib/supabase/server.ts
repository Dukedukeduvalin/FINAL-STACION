import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import type { Database } from "@/types/database.types";

// Cliente Supabase para Server Components, Server Actions y Route Handlers.
// Respeta la sesión del usuario (y por lo tanto RLS) vía las cookies de auth.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Se invoca desde un Server Component sin permiso de escritura;
            // el proxy.ts se encarga de refrescar la sesión en ese caso.
          }
        },
      },
    }
  );
}
