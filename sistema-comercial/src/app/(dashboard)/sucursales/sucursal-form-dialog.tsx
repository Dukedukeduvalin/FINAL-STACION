"use client";

import { useState } from "react";
import { Loader2, Plus, Pencil } from "lucide-react";
import { toast } from "sonner";

import { guardarSucursalAction, type EstadoSucursal } from "./actions";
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
import type { Database } from "@/types/database.types";

type Sucursal = Database["public"]["Tables"]["sucursales"]["Row"];

const initialState: EstadoSucursal = {};

export function SucursalFormDialog({ sucursal }: { sucursal?: Sucursal }) {
  const [open, setOpen] = useState(false);
  const esEdicion = Boolean(sucursal);
  const [state, formAction, isPending] = useServerAction(guardarSucursalAction, initialState, () => {
    toast.success(esEdicion ? "Sucursal actualizada" : "Sucursal creada");
    setOpen(false);
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {esEdicion ? (
          <Button variant="ghost" size="icon" aria-label="Editar sucursal">
            <Pencil className="size-4" />
          </Button>
        ) : (
          <Button size="touch">
            <Plus className="size-4" />
            Nueva sucursal
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <form action={formAction} className="flex flex-col gap-4">
          {sucursal && <input type="hidden" name="id" value={sucursal.id} />}
          <DialogHeader>
            <DialogTitle>{esEdicion ? "Editar sucursal" : "Nueva sucursal"}</DialogTitle>
            <DialogDescription>
              {esEdicion ? "Actualiza los datos de la sucursal." : "Da de alta una nueva sucursal de la distribuidora."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="codigo">Código</Label>
              <Input
                id="codigo"
                name="codigo"
                placeholder="SUC5"
                defaultValue={sucursal?.codigo}
                maxLength={10}
                required
              />
            </div>
            <div className="col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="nombre">Nombre</Label>
              <Input id="nombre" name="nombre" placeholder="Sucursal Norte" defaultValue={sucursal?.nombre} required />
            </div>
            <div className="col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="direccion">Dirección</Label>
              <Input id="direccion" name="direccion" defaultValue={sucursal?.direccion ?? ""} />
            </div>
            <div className="col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="telefono">Teléfono</Label>
              <Input id="telefono" name="telefono" defaultValue={sucursal?.telefono ?? ""} />
            </div>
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
