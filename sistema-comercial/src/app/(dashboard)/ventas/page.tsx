import { requireProfile } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { AbrirTurnoForm } from "./abrir-turno-form";
import { CerrarTurnoDialog } from "./cerrar-turno-dialog";
import { Pos, type ProductoPOS } from "./pos";

export default async function VentasPage() {
  const perfil = await requireProfile(["admin_general", "gerente_sucursal", "cajero"]);
  const supabase = await createClient();

  const { data: turno } = await supabase
    .from("caja_turnos")
    .select("id, sucursal_id, monto_apertura, fecha_apertura, sucursales(nombre)")
    .eq("usuario_id", perfil.id)
    .eq("estado", "abierto")
    .maybeSingle();

  if (!turno) {
    if (perfil.rol === "admin_general") {
      const { data: sucursales } = await supabase.from("sucursales").select("id, codigo, nombre").eq("activa", true).order("codigo");
      return (
        <div className="flex flex-1 items-center justify-center">
          <AbrirTurnoForm sucursales={sucursales ?? []} />
        </div>
      );
    }
    return (
      <div className="flex flex-1 items-center justify-center">
        <AbrirTurnoForm sucursalFija={{ id: perfil.sucursal_id!, nombre: perfil.sucursal_nombre! }} />
      </div>
    );
  }

  const [{ data: productos }, { data: inventario }] = await Promise.all([
    supabase
      .from("productos")
      .select("id, sku, nombre, unidad_base, presentaciones(id, nombre, factor_conversion, precio_venta, activa)")
      .eq("activo", true)
      .order("nombre"),
    supabase.from("inventario").select("producto_id, cantidad").eq("sucursal_id", turno.sucursal_id),
  ]);

  const stockPorProducto = new Map((inventario ?? []).map((i) => [i.producto_id, Number(i.cantidad)]));

  const productosPOS: ProductoPOS[] = (productos ?? []).map((p) => ({
    id: p.id,
    sku: p.sku,
    nombre: p.nombre,
    unidad_base: p.unidad_base,
    stock: stockPorProducto.get(p.id) ?? 0,
    presentaciones: p.presentaciones.filter((pr) => pr.activa),
  }));

  const sucursalNombre = Array.isArray(turno.sucursales) ? turno.sucursales[0]?.nombre : turno.sucursales?.nombre;

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Punto de venta</h1>
          <div className="mt-1 flex items-center gap-2">
            <Badge variant="success">Turno abierto</Badge>
            <span className="text-sm text-muted-foreground">
              {sucursalNombre} — apertura {formatCurrency(Number(turno.monto_apertura))}
            </span>
          </div>
        </div>
        <CerrarTurnoDialog turnoId={turno.id} />
      </div>

      <Pos sucursalId={turno.sucursal_id} turnoId={turno.id} productos={productosPOS} />
    </div>
  );
}
