import { Building2 } from "lucide-react";

import { requireProfile } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { SucursalFormDialog } from "./sucursal-form-dialog";
import { ToggleEstadoButton } from "./toggle-estado-button";

export default async function SucursalesPage() {
  await requireProfile(["admin_general"]);
  const supabase = await createClient();

  const { data: sucursales, error } = await supabase
    .from("sucursales")
    .select("*")
    .order("codigo", { ascending: true });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Sucursales</h1>
          <p className="text-sm text-muted-foreground">
            Administra las sucursales de la empresa. El sistema soporta agregar más sin límite.
          </p>
        </div>
        <SucursalFormDialog />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="size-4" />
            {sucursales?.length ?? 0} sucursal(es) registradas
          </CardTitle>
          <CardDescription>Cada venta, movimiento y usuario queda asociado a una de estas sucursales.</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <p className="text-sm text-destructive">No fue posible cargar las sucursales.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Dirección</TableHead>
                  <TableHead>Teléfono</TableHead>
                  <TableHead>Activa</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sucursales?.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <Badge variant="outline">{s.codigo}</Badge>
                    </TableCell>
                    <TableCell className="font-medium">{s.nombre}</TableCell>
                    <TableCell className="text-muted-foreground">{s.direccion ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{s.telefono ?? "—"}</TableCell>
                    <TableCell>
                      <ToggleEstadoButton id={s.id} activa={s.activa} />
                    </TableCell>
                    <TableCell>
                      <SucursalFormDialog sucursal={s} />
                    </TableCell>
                  </TableRow>
                ))}
                {sucursales?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                      Todavía no hay sucursales registradas.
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
