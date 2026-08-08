"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  producto_id: z.string().uuid(),
  sucursal_id: z.string().uuid(),
  tipo_movimiento: z.enum(["entrada", "salida", "ajuste_positivo", "ajuste_negativo"]),
  cantidad: z.coerce.number().positive("La cantidad debe ser mayor a cero"),
  motivo: z.string().trim().min(5, "Describe brevemente el motivo (mínimo 5 caracteres)"),
});

export type EstadoMovimiento = { error?: string; ok?: boolean };

export async function registrarMovimientoManualAction(
  _prev: EstadoMovimiento,
  formData: FormData
): Promise<EstadoMovimiento> {
  const parsed = schema.safeParse({
    producto_id: formData.get("producto_id"),
    sucursal_id: formData.get("sucursal_id"),
    tipo_movimiento: formData.get("tipo_movimiento"),
    cantidad: formData.get("cantidad"),
    motivo: formData.get("motivo"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("registrar_movimiento_manual", {
    p_producto_id: parsed.data.producto_id,
    p_sucursal_id: parsed.data.sucursal_id,
    p_tipo_movimiento: parsed.data.tipo_movimiento,
    p_cantidad: parsed.data.cantidad,
    p_motivo: parsed.data.motivo,
  });

  if (error) {
    return { error: error.message.replace(/^.*?: /, "") || "No fue posible registrar el movimiento" };
  }

  revalidatePath("/inventario");
  revalidatePath("/inventario/kardex");
  return { ok: true };
}
