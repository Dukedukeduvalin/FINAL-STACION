import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database.types";

// Cliente con la Service Role key: bypassa RLS por completo. SOLO debe
// usarse en Route Handlers/Server Actions que ya validaron por su cuenta que
// quien invoca es admin_general (p. ej. el alta transaccional de usuarios).
// Nunca importar este módulo desde código que se ejecute en el navegador.
export function createAdminClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
