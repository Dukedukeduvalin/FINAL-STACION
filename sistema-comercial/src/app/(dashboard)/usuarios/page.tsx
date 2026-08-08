import { UserCog } from "lucide-react";

import { requireProfile } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ETIQUETAS_ROL } from "@/lib/permisos";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { UsuarioFormDialog } from "./usuario-form-dialog";
import { ToggleActivoButton } from "./toggle-activo-button";
import { ResetPasswordDialog } from "./reset-password-dialog";

export default async function UsuariosPage() {
  await requireProfile(["admin_general"]);
  const supabase = await createClient();

  const [{ data: perfiles, error }, { data: sucursales }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, nombre_completo, rol, sucursal_id, activo, sucursales(nombre)")
      .order("nombre_completo"),
    supabase.from("sucursales").select("*").eq("activa", true).order("nombre"),
  ]);

  const admin = createAdminClient();
  const emailPorId = new Map<string, string>();
  if (perfiles && perfiles.length > 0) {
    // listUsers pagina de a 50 por defecto; suficiente para el volumen esperado en Fase 1.
    const { data: authUsers } = await admin.auth.admin.listUsers({ perPage: 200 });
    authUsers?.users.forEach((u) => {
      if (u.email) emailPorId.set(u.id, u.email);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Usuarios</h1>
          <p className="text-sm text-muted-foreground">
            Crea usuarios, asigna su rol y su sucursal. El acceso queda ligado 1:1 con Supabase Auth.
          </p>
        </div>
        <UsuarioFormDialog sucursales={sucursales ?? []} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserCog className="size-4" />
            {perfiles?.length ?? 0} usuario(s)
          </CardTitle>
          <CardDescription>Roles disponibles: {Object.values(ETIQUETAS_ROL).join(", ")}.</CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <p className="text-sm text-destructive">No fue posible cargar los usuarios.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Correo</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Sucursal</TableHead>
                  <TableHead>Activo</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {perfiles?.map((p) => {
                  const sucursal = Array.isArray(p.sucursales) ? p.sucursales[0] : p.sucursales;
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.nombre_completo}</TableCell>
                      <TableCell className="text-muted-foreground">{emailPorId.get(p.id) ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{ETIQUETAS_ROL[p.rol]}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{sucursal?.nombre ?? "Toda la empresa"}</TableCell>
                      <TableCell>
                        <ToggleActivoButton id={p.id} activo={p.activo} />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <UsuarioFormDialog usuario={p} sucursales={sucursales ?? []} />
                          <ResetPasswordDialog id={p.id} />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {perfiles?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                      Todavía no hay usuarios registrados.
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
