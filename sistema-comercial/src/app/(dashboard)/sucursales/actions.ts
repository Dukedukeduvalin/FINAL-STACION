"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  id: z.string().uuid().optional(),
  codigo: z.string().trim().min(2, "Mínimo 2 caracteres").max(10, "Máximo 10 caracteres").toUpperCase(),
  nombre: z.string().trim().min(3, "Mínimo 3 caracteres"),
  direccion: z.string().trim().optional().or(z.literal("")),
  telefono: z.string().trim().optional().or(z.literal("")),
});

export type EstadoSucursal = { error?: string; ok?: boolean };

export async function guardarSucursalAction(
  _prev: EstadoSucursal,
  formData: FormData
): Promise<EstadoSucursal> {
  const parsed = schema.safeParse({
    id: formData.get("id") || undefined,
    codigo: formData.get("codigo"),
    nombre: formData.get("nombre"),
    direccion: formData.get("direccion"),
    telefono: formData.get("telefono"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const supabase = await createClient();
  const { id, ...valores } = parsed.data;
  const payload = {
    ...valores,
    direccion: valores.direccion || null,
    telefono: valores.telefono || null,
  };

  const { error } = id
    ? await supabase.from("sucursales").update(payload).eq("id", id)
    : await supabase.from("sucursales").insert(payload);

  if (error) {
    if (error.code === "23505") {
      return { error: "Ya existe una sucursal con ese código" };
    }
    return { error: "No fue posible guardar la sucursal (verifique sus permisos)" };
  }

  revalidatePath("/sucursales");
  return { ok: true };
}

export async function cambiarEstadoSucursalAction(id: string, activa: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("sucursales").update({ activa }).eq("id", id);
  if (error) {
    throw new Error("No fue posible actualizar el estado de la sucursal");
  }
  revalidatePath("/sucursales");
}
