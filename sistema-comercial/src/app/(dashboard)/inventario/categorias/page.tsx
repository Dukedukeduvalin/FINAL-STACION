import { requireProfile } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { CategoriaFormDialog } from "./categoria-form-dialog";
import { ToggleEstadoButton } from "./toggle-estado-button";

export default async function CategoriasPage() {
  await requireProfile(["admin_general", "compras"]);
  const supabase = await createClient();

  const { data: categorias, error } = await supabase.from("categorias").select("*").order("nombre");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-end">
        <CategoriaFormDialog />
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{categorias?.length ?? 0} categoría(s)</CardTitle>
          <CardDescription>Usadas para clasificar los productos del catálogo.</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <p className="text-sm text-destructive">No fue posible cargar las categorías.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Descripción</TableHead>
                  <TableHead>Activa</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {categorias?.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.nombre}</TableCell>
                    <TableCell className="text-muted-foreground">{c.descripcion ?? "—"}</TableCell>
                    <TableCell>
                      <ToggleEstadoButton id={c.id} activa={c.activa} />
                    </TableCell>
                    <TableCell>
                      <CategoriaFormDialog categoria={c} />
                    </TableCell>
                  </TableRow>
                ))}
                {categorias?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                      Todavía no hay categorías registradas.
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
