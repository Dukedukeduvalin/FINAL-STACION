import { requireProfile } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatNumber } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

const ETIQUETAS_TIPO: Record<string, string> = {
  entrada: "Entrada",
  salida: "Salida",
  ajuste_positivo: "Ajuste (+)",
  ajuste_negativo: "Ajuste (-)",
  traspaso_salida: "Traspaso (salida)",
  traspaso_entrada: "Traspaso (entrada)",
  venta: "Venta",
  devolucion: "Devolución",
};

const ES_ENTRADA = new Set(["entrada", "ajuste_positivo", "traspaso_entrada", "devolucion"]);

export default async function KardexPage() {
  await requireProfile(["admin_general", "gerente_sucursal", "almacen"]);
  const supabase = await createClient();

  const { data: movimientos, error } = await supabase
    .from("kardex_movimientos")
    .select("id, tipo_movimiento, cantidad, saldo_anterior, saldo_nuevo, motivo, created_at, productos(nombre), sucursales(codigo)")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Kardex — últimos movimientos</CardTitle>
        <CardDescription>Bitácora de todo cambio de inventario, con saldo anterior y nuevo.</CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <p className="text-sm text-destructive">No fue posible cargar el kardex.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Sucursal</TableHead>
                <TableHead>Producto</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
                <TableHead className="text-right">Saldo anterior</TableHead>
                <TableHead className="text-right">Saldo nuevo</TableHead>
                <TableHead>Motivo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {movimientos?.map((m) => {
                const producto = Array.isArray(m.productos) ? m.productos[0] : m.productos;
                const sucursal = Array.isArray(m.sucursales) ? m.sucursales[0] : m.sucursales;
                const entrada = ES_ENTRADA.has(m.tipo_movimiento);
                return (
                  <TableRow key={m.id}>
                    <TableCell className="text-muted-foreground">{formatDateTime(m.created_at)}</TableCell>
                    <TableCell>{sucursal?.codigo}</TableCell>
                    <TableCell className="font-medium">{producto?.nombre}</TableCell>
                    <TableCell>
                      <Badge variant={entrada ? "success" : "secondary"}>{ETIQUETAS_TIPO[m.tipo_movimiento]}</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {entrada ? "+" : "-"}
                      {formatNumber(Number(m.cantidad))}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatNumber(Number(m.saldo_anterior))}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {formatNumber(Number(m.saldo_nuevo))}
                    </TableCell>
                    <TableCell className="max-w-48 truncate text-muted-foreground" title={m.motivo ?? undefined}>
                      {m.motivo ?? "—"}
                    </TableCell>
                  </TableRow>
                );
              })}
              {movimientos?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                    Todavía no hay movimientos de kardex.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
