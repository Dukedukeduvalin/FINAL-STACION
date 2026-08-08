"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import type { Database, MetodoPago } from "@/types/database.types";

export type EstadoTurnoForm = { error?: string; ok?: boolean };

const abrirTurnoSchema = z.object({
  sucursal_id: z.string().uuid(),
  monto_apertura: z.coerce.number().min(0, "No puede ser negativo"),
});

export async function abrirTurnoAction(_prev: EstadoTurnoForm, formData: FormData): Promise<EstadoTurnoForm> {
  const parsed = abrirTurnoSchema.safeParse({
    sucursal_id: formData.get("sucursal_id"),
    monto_apertura: formData.get("monto_apertura"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("abrir_turno", {
    p_sucursal_id: parsed.data.sucursal_id,
    p_monto_apertura: parsed.data.monto_apertura,
  });

  if (error) {
    return { error: error.message.replace(/^.*?: /, "") || "No fue posible abrir el turno" };
  }

  revalidatePath("/ventas");
  return { ok: true };
}

const cerrarTurnoSchema = z.object({
  turno_id: z.string().uuid(),
  monto_cierre: z.coerce.number().min(0, "No puede ser negativo"),
});

export async function cerrarTurnoAction(_prev: EstadoTurnoForm, formData: FormData): Promise<EstadoTurnoForm> {
  const parsed = cerrarTurnoSchema.safeParse({
    turno_id: formData.get("turno_id"),
    monto_cierre: formData.get("monto_cierre"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("cerrar_turno", {
    p_turno_id: parsed.data.turno_id,
    p_monto_cierre: parsed.data.monto_cierre,
  });

  if (error) {
    return { error: error.message.replace(/^.*?: /, "") || "No fue posible cerrar el turno" };
  }

  revalidatePath("/ventas");
  return { ok: true };
}

export type ItemVenta = {
  producto_id: string;
  presentacion_id: string;
  cantidad_presentacion: number;
};

export type PagoVenta = {
  metodo_pago: MetodoPago;
  monto: number;
  referencia?: string;
};

export type ResultadoVenta =
  | { ok: true; venta: Database["public"]["Tables"]["ventas"]["Row"] }
  | { ok: false; error: string };

export async function registrarVentaAction(params: {
  sucursalId: string;
  turnoId: string;
  items: ItemVenta[];
  pagos: PagoVenta[];
  descuento: number;
}): Promise<ResultadoVenta> {
  if (params.items.length === 0) {
    return { ok: false, error: "Agrega al menos un producto al carrito" };
  }
  if (params.pagos.length === 0) {
    return { ok: false, error: "Registra al menos un pago" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("registrar_venta", {
      p_sucursal_id: params.sucursalId,
      p_turno_id: params.turnoId,
      p_items: params.items,
      p_pagos: params.pagos,
      p_descuento: params.descuento,
    })
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message.replace(/^.*?: /, "") || "No fue posible registrar la venta" };
  }

  revalidatePath("/ventas");
  revalidatePath("/inventario");
  revalidatePath("/dashboard");
  return { ok: true, venta: data };
}
