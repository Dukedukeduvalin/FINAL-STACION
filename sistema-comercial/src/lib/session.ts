import "server-only";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import type { RolUsuario } from "@/types/database.types";

export type PerfilActual = {
  id: string;
  email: string | null;
  nombre_completo: string;
  rol: RolUsuario;
  sucursal_id: string | null;
  sucursal_nombre: string | null;
  activo: boolean;
};

// Defensa en profundidad: además de RLS y de proxy.ts, cada página del
// dashboard puede exigir sesión + rol explícitamente antes de renderizar.
export async function requireProfile(rolesPermitidos?: readonly RolUsuario[]): Promise<PerfilActual> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, nombre_completo, rol, sucursal_id, activo, sucursales(nombre)")
    .eq("id", user.id)
    .single();

  if (error || !profile || !profile.activo) {
    redirect("/login?error=cuenta_inactiva");
  }

  if (rolesPermitidos && !rolesPermitidos.includes(profile.rol)) {
    redirect("/dashboard?error=sin_permiso");
  }

  const sucursal = profile.sucursales as { nombre: string } | { nombre: string }[] | null;
  const sucursalNombre = Array.isArray(sucursal) ? sucursal[0]?.nombre ?? null : sucursal?.nombre ?? null;

  return {
    id: profile.id,
    email: user.email ?? null,
    nombre_completo: profile.nombre_completo,
    rol: profile.rol,
    sucursal_id: profile.sucursal_id,
    sucursal_nombre: sucursalNombre,
    activo: profile.activo,
  };
}
