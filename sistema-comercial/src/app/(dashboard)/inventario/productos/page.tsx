import { Package } from "lucide-react";

import { requireProfile } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ProductoFormDialog } from "./producto-form-dialog";
import { PresentacionesDialog } from "./presentaciones-dialog";
import { ToggleActivoButton } from "./toggle-activo-button";

export default async function ProductosPage() {
  await requireProfile(["admin_general", "compras"]);
  const supabase = await createClient();

  const [{ data: productos, error }, { data: categorias }] = await Promise.all([
    supabase
      .from("productos")
      .select("*, categorias(nombre), presentaciones(*)")
      .order("nombre"),
    supabase.from("categorias").select("id, nombre").eq("activa", true).order("nombre"),
  ]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-end">
        <ProductoFormDialog categorias={categorias ?? []} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Package className="size-4" />
            {productos?.length ?? 0} producto(s)
          </CardTitle>
          <CardDescription>
            Cada producto define su unidad base; sus presentaciones convierten a esa unidad para la venta a granel.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <p className="text-sm text-destructive">No fue posible cargar los productos.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Categoría</TableHead>
                  <TableHead>Unidad base</TableHead>
                  <TableHead>Presentaciones</TableHead>
                  <TableHead>Activo</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {productos?.map((p) => {
                  const categoria = Array.isArray(p.categorias) ? p.categorias[0] : p.categorias;
                  return (
                    <TableRow key={p.id}>
                      <TableCell>
                        <Badge variant="outline">{p.sku}</Badge>
                      </TableCell>
                      <TableCell className="font-medium">{p.nombre}</TableCell>
                      <TableCell className="text-muted-foreground">{categoria?.nombre ?? "—"}</TableCell>
                      <TableCell className="text-muted-foreground">{p.unidad_base}</TableCell>
                      <TableCell className="text-muted-foreground">{p.presentaciones.length}</TableCell>
                      <TableCell>
                        <ToggleActivoButton id={p.id} activo={p.activo} />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <ProductoFormDialog producto={p} categorias={categorias ?? []} />
                          <PresentacionesDialog
                            productoId={p.id}
                            productoNombre={p.nombre}
                            unidadBase={p.unidad_base}
                            presentaciones={p.presentaciones}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {productos?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                      Todavía no hay productos registrados.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
