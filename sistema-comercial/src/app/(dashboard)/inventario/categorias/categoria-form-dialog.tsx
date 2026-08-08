"use client";

import { useState } from "react";
import { Loader2, Plus, Pencil } from "lucide-react";
import { toast } from "sonner";

import { guardarCategoriaAction, type EstadoCategoria } from "./actions";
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
import type { Database } from "@/types/database.types";

type Categoria = Database["public"]["Tables"]["categorias"]["Row"];
const initialState: EstadoCategoria = {};

export function CategoriaFormDialog({ categoria }: { categoria?: Categoria }) {
  const [open, setOpen] = useState(false);
  const esEdicion = Boolean(categoria);
  const [state, formAction, isPending] = useServerAction(guardarCategoriaAction, initialState, () => {
    toast.success(esEdicion ? "Categoría actualizada" : "Categoría creada");
    setOpen(false);
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {esEdicion ? (
          <Button variant="ghost" size="icon" aria-label="Editar categoría">
            <Pencil className="size-4" />
          </Button>
        ) : (
          <Button size="touch">
            <Plus className="size-4" />
            Nueva categoría
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <form action={formAction} className="flex flex-col gap-4">
          {categoria && <input type="hidden" name="id" value={categoria.id} />}
          <DialogHeader>
            <DialogTitle>{esEdicion ? "Editar categoría" : "Nueva categoría"}</DialogTitle>
            <DialogDescription>Agrupa los productos del catálogo para facilitar su búsqueda.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="nombre">Nombre</Label>
              <Input id="nombre" name="nombre" defaultValue={categoria?.nombre} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="descripcion">Descripción</Label>
              <Textarea id="descripcion" name="descripcion" defaultValue={categoria?.descripcion ?? ""} />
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
