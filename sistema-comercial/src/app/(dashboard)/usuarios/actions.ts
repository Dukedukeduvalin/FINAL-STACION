"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { RolUsuario } from "@/types/database.types";

const ROLES: [RolUsuario, ...RolUsuario[]] = [
  "admin_general",
  "gerente_sucursal",
  "cajero",
  "almacen",
  "compras",
  "repartidor",
];

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado");

  const { data: perfil } = await supabase.from("profiles").select("rol").eq("id", user.id).single();
  if (perfil?.rol !== "admin_general") throw new Error("No autorizado");

  return user;
}

const baseSchema = z.object({
  nombre_completo: z.string().trim().min(3, "Mínimo 3 caracteres"),
  rol: z.enum(ROLES),
  sucursal_id: z.string().uuid().optional().or(z.literal("")),
});

function validarSucursalPorRol(data: { rol: RolUsuario; sucursal_id?: string }) {
  if (data.rol === "admin_general") return !data.sucursal_id;
  return Boolean(data.sucursal_id);
}

const crearSchema = baseSchema
  .extend({
    email: z.string().trim().email("Correo inválido"),
    password: z.string().min(8, "Mínimo 8 caracteres"),
  })
  .refine(validarSucursalPorRol, {
    message: "Seleccione una sucursal para este rol (el Administrador General no debe tener sucursal)",
    path: ["sucursal_id"],
  });

const actualizarSchema = baseSchema
  .extend({ id: z.string().uuid() })
  .refine(validarSucursalPorRol, {
    message: "Seleccione una sucursal para este rol (el Administrador General no debe tener sucursal)",
    path: ["sucursal_id"],
  });

export type EstadoUsuario = { error?: string; ok?: boolean };

export async function crearUsuarioAction(_prev: EstadoUsuario, formData: FormData): Promise<EstadoUsuario> {
  try {
    await requireAdmin();
  } catch {
    return { error: "No autorizado" };
  }

  const parsed = crearSchema.safeParse({
    nombre_completo: formData.get("nombre_completo"),
    email: formData.get("email"),
    password: formData.get("password"),
    rol: formData.get("rol"),
    sucursal_id: formData.get("sucursal_id") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const admin = createAdminClient();
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
  });

  if (createError || !created.user) {
    const yaExiste = createError?.message?.toLowerCase().includes("already");
    return { error: yaExiste ? "Ya existe un usuario con ese correo" : "No fue posible crear el usuario" };
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    nombre_completo: parsed.data.nombre_completo,
    rol: parsed.data.rol,
    sucursal_id: parsed.data.rol === "admin_general" ? null : parsed.data.sucursal_id || null,
  });

  if (profileError) {
    // Compensación: si el perfil no se pudo crear, no dejar un usuario de auth huérfano.
    await admin.auth.admin.deleteUser(created.user.id);
    return { error: "No fue posible crear el perfil del usuario" };
  }

  revalidatePath("/usuarios");
  return { ok: true };
}

export async function actualizarUsuarioAction(_prev: EstadoUsuario, formData: FormData): Promise<EstadoUsuario> {
  try {
    await requireAdmin();
  } catch {
    return { error: "No autorizado" };
  }

  const parsed = actualizarSchema.safeParse({
    id: formData.get("id"),
    nombre_completo: formData.get("nombre_completo"),
    rol: formData.get("rol"),
    sucursal_id: formData.get("sucursal_id") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const admin = createAdminClient();
  const { id, ...valores } = parsed.data;
  const { error } = await admin
    .from("profiles")
    .update({
      nombre_completo: valores.nombre_completo,
      rol: valores.rol,
      sucursal_id: valores.rol === "admin_general" ? null : valores.sucursal_id || null,
    })
    .eq("id", id);

  if (error) {
    return { error: "No fue posible actualizar el usuario" };
  }

  revalidatePath("/usuarios");
  return { ok: true };
}

export async function cambiarActivoUsuarioAction(id: string, activo: boolean) {
  await requireAdmin();
  const admin = createAdminClient();
  const { error } = await admin.from("profiles").update({ activo }).eq("id", id);
  if (error) throw new Error("No fue posible actualizar el estado del usuario");
  revalidatePath("/usuarios");
}

const resetPasswordSchema = z.object({
  id: z.string().uuid(),
  password: z.string().min(8, "Mínimo 8 caracteres"),
});

export async function restablecerPasswordAction(
  _prev: EstadoUsuario,
  formData: FormData
): Promise<EstadoUsuario> {
  try {
    await requireAdmin();
  } catch {
    return { error: "No autorizado" };
  }

  const parsed = resetPasswordSchema.safeParse({
    id: formData.get("id"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(parsed.data.id, {
    password: parsed.data.password,
  });
  if (error) {
    return { error: "No fue posible restablecer la contraseña" };
  }

  return { ok: true };
}
