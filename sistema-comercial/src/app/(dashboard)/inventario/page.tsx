import { requireProfile } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { formatNumber } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { MovimientoManualDialog } from "./movimiento-manual-dialog";

type FilaInventario = {
  cantidad: number;
  producto_id: string;
  sucursal_id: string;
  productos: { nombre: string; sku: string; unidad_base: string } | { nombre: string; sku: string; unidad_base: string }[] | null;
  sucursales: { codigo: string; nombre: string } | { codigo: string; nombre: string }[] | null;
};

function uno<T>(v: T | T[] | null): T | null {
  return Array.isArray(v) ? v[0] ?? null : v;
}

export default async function ExistenciasPage() {
  const perfil = await requireProfile(["admin_general", "gerente_sucursal", "almacen", "compras"]);
  const supabase = await createClient();

  const [{ data: filas, error }, { data: productosActivos }, { data: sucursalesActivas }] = await Promise.all([
    supabase
      .from("inventario")
      .select("cantidad, producto_id, sucursal_id, productos(nombre, sku, unidad_base), sucursales(codigo, nombre)")
      .returns<FilaInventario[]>(),
    supabase.from("productos").select("id, nombre, unidad_base").eq("activo", true).order("nombre"),
    supabase.from("sucursales").select("id, codigo, nombre").eq("activa", true).order("codigo"),
  ]);

  const puedeRegistrarMovimiento = perfil.rol === "admin_general" || perfil.rol === "almacen";

  const sucursalesCols = new Map<string, { codigo: string; nombre: string }>();
  const productosRows = new Map<
    string,
    { nombre: string; sku: string; unidad_base: string; total: number; porSucursal: Map<string, number> }
  >();

  for (const fila of filas ?? []) {
    const producto = uno(fila.productos);
    const sucursal = uno(fila.sucursales);
    if (!producto || !sucursal) continue;

    if (!sucursalesCols.has(fila.sucursal_id)) {
      sucursalesCols.set(fila.sucursal_id, sucursal);
    }
    if (!productosRows.has(fila.producto_id)) {
      productosRows.set(fila.producto_id, {
        nombre: producto.nombre,
        sku: producto.sku,
        unidad_base: producto.unidad_base,
        total: 0,
        porSucursal: new Map(),
      });
    }
    const row = productosRows.get(fila.producto_id)!;
    row.porSucursal.set(fila.sucursal_id, Number(fila.cantidad));
    row.total += Number(fila.cantidad);
  }

  const columnas = Array.from(sucursalesCols.entries()).sort((a, b) => a[1].codigo.localeCompare(b[1].codigo));
  const filasOrdenadas = Array.from(productosRows.values()).sort((a, b) => a.nombre.localeCompare(b.nombre));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-end">
        {puedeRegistrarMovimiento && (
          <MovimientoManualDialog productos={productosActivos ?? []} sucursales={sucursalesActivas ?? []} />
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {perfil.sucursal_id ? `Existencias — ${perfil.sucursal_nombre}` : "Existencias por sucursal"}
          </CardTitle>
          <CardDescription>
            Cantidades expresadas en la unidad base de cada producto (litro, kilogramo, pieza o unidad).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <p className="text-sm text-destructive">No fue posible cargar el inventario.</p>
          ) : filasOrdenadas.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Todavía no hay existencias registradas. Usa &quot;Registrar movimiento&quot; para la carga inicial.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Producto</TableHead>
                  {columnas.map(([id, s]) => (
                    <TableHead key={id} className="text-right">
                      {s.codigo}
                    </TableHead>
                  ))}
                  {columnas.length > 1 && <TableHead className="text-right font-semibold">Total empresa</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filasOrdenadas.map((row) => (
                  <TableRow key={row.sku}>
                    <TableCell>
                      <div className="font-medium">{row.nombre}</div>
                      <div className="text-xs text-muted-foreground">{row.sku}</div>
                    </TableCell>
                    {columnas.map(([id]) => (
                      <TableCell key={id} className="text-right tabular-nums">
                        {row.porSucursal.has(id)
                          ? `${formatNumber(row.porSucursal.get(id)!)} ${row.unidad_base}`
                          : "—"}
                      </TableCell>
                    ))}
                    {columnas.length > 1 && (
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatNumber(row.total)} {row.unidad_base}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
