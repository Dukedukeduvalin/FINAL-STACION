"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

const UNIDADES = ["litro", "kilogramo", "pieza", "unidad"] as const;

const productoSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z.string().trim().min(2, "Mínimo 2 caracteres").toUpperCase(),
  nombre: z.string().trim().min(2, "Mínimo 2 caracteres"),
  descripcion: z.string().trim().optional().or(z.literal("")),
  categoria_id: z.string().uuid().optional().or(z.literal("")),
  unidad_base: z.enum(UNIDADES),
});

export type EstadoProducto = { error?: string; ok?: boolean };

export async function guardarProductoAction(
  _prev: EstadoProducto,
  formData: FormData
): Promise<EstadoProducto> {
  const parsed = productoSchema.safeParse({
    id: formData.get("id") || undefined,
    sku: formData.get("sku"),
    nombre: formData.get("nombre"),
    descripcion: formData.get("descripcion"),
    categoria_id: formData.get("categoria_id") || undefined,
    unidad_base: formData.get("unidad_base"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const supabase = await createClient();
  const { id, ...valores } = parsed.data;
  const payload = {
    ...valores,
    descripcion: valores.descripcion || null,
    categoria_id: valores.categoria_id || null,
  };

  const { error } = id
    ? await supabase.from("productos").update(payload).eq("id", id)
    : await supabase.from("productos").insert(payload);

  if (error) {
    return { error: error.code === "23505" ? "Ya existe un producto con ese SKU" : "No fue posible guardar el producto" };
  }

  revalidatePath("/inventario/productos");
  return { ok: true };
}

export async function cambiarEstadoProductoAction(id: string, activo: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("productos").update({ activo }).eq("id", id);
  if (error) throw new Error("No fue posible actualizar el producto");
  revalidatePath("/inventario/productos");
}

const presentacionSchema = z.object({
  id: z.string().uuid().optional(),
  producto_id: z.string().uuid(),
  nombre: z.string().trim().min(1, "Requerido"),
  factor_conversion: z.coerce.number().positive("Debe ser mayor a cero"),
  precio_venta: z.coerce.number().nonnegative("No puede ser negativo"),
  codigo_barras: z.string().trim().optional().or(z.literal("")),
});

export type EstadoPresentacion = { error?: string; ok?: boolean };

export async function guardarPresentacionAction(
  _prev: EstadoPresentacion,
  formData: FormData
): Promise<EstadoPresentacion> {
  const parsed = presentacionSchema.safeParse({
    id: formData.get("id") || undefined,
    producto_id: formData.get("producto_id"),
    nombre: formData.get("nombre"),
    factor_conversion: formData.get("factor_conversion"),
    precio_venta: formData.get("precio_venta"),
    codigo_barras: formData.get("codigo_barras"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const supabase = await createClient();
  const { id, ...valores } = parsed.data;
  const payload = { ...valores, codigo_barras: valores.codigo_barras || null };

  const { error } = id
    ? await supabase.from("presentaciones").update(payload).eq("id", id)
    : await supabase.from("presentaciones").insert(payload);

  if (error) {
    return {
      error:
        error.code === "23505"
          ? "Ya existe una presentación con ese nombre o código de barras para este producto"
          : "No fue posible guardar la presentación",
    };
  }

  revalidatePath("/inventario/productos");
  return { ok: true };
}

export async function eliminarPresentacionAction(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("presentaciones").delete().eq("id", id);
  if (error) {
    throw new Error(
      error.code === "23503"
        ? "No se puede eliminar: la presentación ya tiene ventas registradas. Desactívala en su lugar."
        : "No fue posible eliminar la presentación"
    );
  }
  revalidatePath("/inventario/productos");
}

export async function cambiarEstadoPresentacionAction(id: string, activa: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("presentaciones").update({ activa }).eq("id", id);
  if (error) throw new Error("No fue posible actualizar la presentación");
  revalidatePath("/inventario/productos");
}
