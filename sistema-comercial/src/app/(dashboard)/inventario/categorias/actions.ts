"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  id: z.string().uuid().optional(),
  nombre: z.string().trim().min(2, "Mínimo 2 caracteres"),
  descripcion: z.string().trim().optional().or(z.literal("")),
});

export type EstadoCategoria = { error?: string; ok?: boolean };

export async function guardarCategoriaAction(
  _prev: EstadoCategoria,
  formData: FormData
): Promise<EstadoCategoria> {
  const parsed = schema.safeParse({
    id: formData.get("id") || undefined,
    nombre: formData.get("nombre"),
    descripcion: formData.get("descripcion"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const supabase = await createClient();
  const { id, ...valores } = parsed.data;
  const payload = { ...valores, descripcion: valores.descripcion || null };

  const { error } = id
    ? await supabase.from("categorias").update(payload).eq("id", id)
    : await supabase.from("categorias").insert(payload);

  if (error) {
    return { error: error.code === "23505" ? "Ya existe una categoría con ese nombre" : "No fue posible guardar la categoría" };
  }

  revalidatePath("/inventario/categorias");
  return { ok: true };
}

export async function cambiarEstadoCategoriaAction(id: string, activa: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("categorias").update({ activa }).eq("id", id);
  if (error) throw new Error("No fue posible actualizar la categoría");
  revalidatePath("/inventario/categorias");
}
