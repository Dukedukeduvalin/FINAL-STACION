import Link from "next/link";
import { ShoppingCart, Package, AlertTriangle, Wallet } from "lucide-react";

import { requireProfile } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default async function DashboardPage() {
  const perfil = await requireProfile();
  const supabase = await createClient();

  const inicioDia = new Date();
  inicioDia.setHours(0, 0, 0, 0);

  const [{ data: ventasHoy }, { data: turnoAbierto }, { data: inventarioBajo }] = await Promise.all([
    supabase
      .from("ventas")
      .select("total")
      .eq("estado", "completada")
      .gte("created_at", inicioDia.toISOString()),
    supabase
      .from("caja_turnos")
      .select("id, sucursal_id, monto_apertura, fecha_apertura")
      .eq("usuario_id", perfil.id)
      .eq("estado", "abierto")
      .maybeSingle(),
    perfil.rol === "admin_general" || perfil.rol === "gerente_sucursal" || perfil.rol === "almacen"
      ? supabase
          .from("inventario")
          .select("cantidad, productos(nombre, unidad_base)")
          .lt("cantidad", 10)
          .order("cantidad", { ascending: true })
          .limit(8)
      : Promise.resolve({ data: null }),
  ]);

  const totalHoy = (ventasHoy ?? []).reduce((acc, v) => acc + Number(v.total), 0);
  const numVentasHoy = ventasHoy?.length ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Hola, {perfil.nombre_completo.split(" ")[0]}
        </h1>
        <p className="text-sm text-muted-foreground">
          {perfil.sucursal_nombre ? `Sucursal: ${perfil.sucursal_nombre}` : "Vista consolidada — toda la empresa"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Ventas de hoy</CardTitle>
            <ShoppingCart className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{formatCurrency(totalHoy)}</p>
            <p className="text-xs text-muted-foreground">{numVentasHoy} venta(s) registradas</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Turno de caja</CardTitle>
            <Wallet className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {turnoAbierto ? (
              <>
                <Badge variant="success" className="w-fit">Abierto</Badge>
                <p className="text-xs text-muted-foreground">
                  Apertura: {formatCurrency(Number(turnoAbierto.monto_apertura))}
                </p>
              </>
            ) : (
              <>
                <Badge variant="outline" className="w-fit">Sin turno abierto</Badge>
                {(perfil.rol === "cajero" || perfil.rol === "gerente_sucursal" || perfil.rol === "admin_general") && (
                  <Button asChild size="sm" variant="secondary" className="w-fit">
                    <Link href="/ventas">Ir a Ventas</Link>
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Accesos rápidos</CardTitle>
            <Package className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/inventario">Inventario</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/ventas">Punto de venta</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {inventarioBajo && inventarioBajo.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="size-4 text-warning" />
              Existencias bajas
            </CardTitle>
            <CardDescription>Productos con menos de 10 unidades base disponibles.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {inventarioBajo.map((item, idx) => {
              const producto = Array.isArray(item.productos) ? item.productos[0] : item.productos;
              return (
                <div key={idx} className="flex items-center justify-between border-b pb-2 text-sm last:border-0">
                  <span>{producto?.nombre ?? "Producto"}</span>
                  <span className="font-medium text-warning">
                    {formatNumber(Number(item.cantidad))} {producto?.unidad_base}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
