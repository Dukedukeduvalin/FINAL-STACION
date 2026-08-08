"use client";

import { useState } from "react";
import { Loader2, Plus, Pencil } from "lucide-react";
import { toast } from "sonner";

import { guardarProductoAction, type EstadoProducto } from "./actions";
import { useServerAction } from "@/hooks/use-server-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import type { Database, UnidadMedida } from "@/types/database.types";

type Producto = Database["public"]["Tables"]["productos"]["Row"];
type Categoria = { id: string; nombre: string };

const initialState: EstadoProducto = {};
const UNIDADES: { value: UnidadMedida; label: string }[] = [
  { value: "litro", label: "Litro" },
  { value: "kilogramo", label: "Kilogramo" },
  { value: "pieza", label: "Pieza" },
  { value: "unidad", label: "Unidad" },
];

export function ProductoFormDialog({ producto, categorias }: { producto?: Producto; categorias: Categoria[] }) {
  const [open, setOpen] = useState(false);
  const esEdicion = Boolean(producto);
  const [state, formAction, isPending] = useServerAction(guardarProductoAction, initialState, () => {
    toast.success(esEdicion ? "Producto actualizado" : "Producto creado");
    setOpen(false);
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {esEdicion ? (
          <Button variant="ghost" size="icon" aria-label="Editar producto">
            <Pencil className="size-4" />
          </Button>
        ) : (
          <Button size="touch">
            <Plus className="size-4" />
            Nuevo producto
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <form action={formAction} className="flex flex-col gap-4">
          {producto && <input type="hidden" name="id" value={producto.id} />}
          <DialogHeader>
            <DialogTitle>{esEdicion ? "Editar producto" : "Nuevo producto"}</DialogTitle>
            <DialogDescription>
              La unidad base define en qué se controla el inventario (ej. litro para productos a granel).
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sku">SKU</Label>
              <Input id="sku" name="sku" defaultValue={producto?.sku} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="unidad_base">Unidad base</Label>
              <Select name="unidad_base" defaultValue={producto?.unidad_base ?? "litro"} required>
                <SelectTrigger id="unidad_base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UNIDADES.map((u) => (
                    <SelectItem key={u.value} value={u.value}>
                      {u.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="nombre">Nombre</Label>
              <Input id="nombre" name="nombre" defaultValue={producto?.nombre} required />
            </div>
            <div className="col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="categoria_id">Categoría</Label>
              <Select name="categoria_id" defaultValue={producto?.categoria_id ?? undefined}>
                <SelectTrigger id="categoria_id">
                  <SelectValue placeholder="Sin categoría" />
                </SelectTrigger>
                <SelectContent>
                  {categorias.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="descripcion">Descripción</Label>
              <Textarea id="descripcion" name="descripcion" defaultValue={producto?.descripcion ?? ""} />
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
