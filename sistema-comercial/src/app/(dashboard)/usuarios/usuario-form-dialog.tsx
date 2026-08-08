"use client";

import { useState } from "react";
import { Loader2, Plus, Pencil } from "lucide-react";
import { toast } from "sonner";

import { crearUsuarioAction, actualizarUsuarioAction, type EstadoUsuario } from "./actions";
import { ETIQUETAS_ROL } from "@/lib/permisos";
import { useServerAction } from "@/hooks/use-server-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import type { Database, RolUsuario } from "@/types/database.types";

type Sucursal = Database["public"]["Tables"]["sucursales"]["Row"];
type Usuario = {
  id: string;
  nombre_completo: string;
  rol: RolUsuario;
  sucursal_id: string | null;
};

const initialState: EstadoUsuario = {};
const ROLES: RolUsuario[] = ["admin_general", "gerente_sucursal", "cajero", "almacen", "compras", "repartidor"];

export function UsuarioFormDialog({
  usuario,
  sucursales,
}: {
  usuario?: Usuario;
  sucursales: Sucursal[];
}) {
  const [open, setOpen] = useState(false);
  const [rol, setRol] = useState<RolUsuario>(usuario?.rol ?? "cajero");
  const esEdicion = Boolean(usuario);
  const action = esEdicion ? actualizarUsuarioAction : crearUsuarioAction;
  const [state, formAction, isPending] = useServerAction(action, initialState, () => {
    toast.success(esEdicion ? "Usuario actualizado" : "Usuario creado");
    setOpen(false);
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {esEdicion ? (
          <Button variant="ghost" size="icon" aria-label="Editar usuario">
            <Pencil className="size-4" />
          </Button>
        ) : (
          <Button size="touch">
            <Plus className="size-4" />
            Nuevo usuario
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <form action={formAction} className="flex flex-col gap-4">
          {usuario && <input type="hidden" name="id" value={usuario.id} />}
          <DialogHeader>
            <DialogTitle>{esEdicion ? "Editar usuario" : "Nuevo usuario"}</DialogTitle>
            <DialogDescription>
              {esEdicion
                ? "Actualiza el rol y la sucursal del usuario."
                : "Se crea la cuenta de acceso y su perfil de negocio en un solo paso."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="nombre_completo">Nombre completo</Label>
              <Input
                id="nombre_completo"
                name="nombre_completo"
                defaultValue={usuario?.nombre_completo}
                required
              />
            </div>

            {!esEdicion && (
              <>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="email">Correo</Label>
                  <Input id="email" name="email" type="email" required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="password">Contraseña temporal</Label>
                  <Input id="password" name="password" type="password" minLength={8} required />
                </div>
              </>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rol">Rol</Label>
              <Select name="rol" value={rol} onValueChange={(v) => setRol(v as RolUsuario)}>
                <SelectTrigger id="rol">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ETIQUETAS_ROL[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {rol !== "admin_general" && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sucursal_id">Sucursal</Label>
                <Select name="sucursal_id" defaultValue={usuario?.sucursal_id ?? undefined}>
                  <SelectTrigger id="sucursal_id">
                    <SelectValue placeholder="Selecciona una sucursal" />
                  </SelectTrigger>
                  <SelectContent>
                    {sucursales.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {state.error && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>
          )}

          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
