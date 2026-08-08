"use client";

import { useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { guardarPresentacionAction, type EstadoPresentacion } from "./actions";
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

type Presentacion = Database["public"]["Tables"]["presentaciones"]["Row"];
const initialState: EstadoPresentacion = {};

export function PresentacionFormDialog({
  productoId,
  unidadBase,
  presentacion,
  trigger,
}: {
  productoId: string;
  unidadBase: string;
  presentacion?: Presentacion;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const esEdicion = Boolean(presentacion);
  const [state, formAction, isPending] = useServerAction(guardarPresentacionAction, initialState, () => {
    toast.success(esEdicion ? "Presentación actualizada" : "Presentación creada");
    setOpen(false);
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form action={formAction} className="flex flex-col gap-4">
          <input type="hidden" name="producto_id" value={productoId} />
          {presentacion && <input type="hidden" name="id" value={presentacion.id} />}
          <DialogHeader>
            <DialogTitle>{esEdicion ? "Editar presentación" : "Nueva presentación"}</DialogTitle>
            <DialogDescription>
              El factor de conversión indica cuántas {unidadBase}(s) representa una unidad de esta presentación.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="nombre">Nombre</Label>
              <Input id="nombre" name="nombre" placeholder="Ej. Garrafa 20 L" defaultValue={presentacion?.nombre} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="factor_conversion">Factor de conversión ({unidadBase})</Label>
              <Input
                id="factor_conversion"
                name="factor_conversion"
                type="number"
                min={0}
                step="any"
                defaultValue={presentacion?.factor_conversion}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="precio_venta">Precio de venta</Label>
              <Input
                id="precio_venta"
                name="precio_venta"
                type="number"
                min={0}
                step="0.01"
                defaultValue={presentacion?.precio_venta}
                required
              />
            </div>
            <div className="col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="codigo_barras">Código de barras (opcional)</Label>
              <Input id="codigo_barras" name="codigo_barras" defaultValue={presentacion?.codigo_barras ?? ""} />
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
