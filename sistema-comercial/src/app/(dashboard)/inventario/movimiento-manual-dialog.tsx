"use client";

import { useState } from "react";
import { Loader2, PackagePlus } from "lucide-react";
import { toast } from "sonner";

import { registrarMovimientoManualAction, type EstadoMovimiento } from "./actions";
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

type Producto = { id: string; nombre: string; unidad_base: string };
type Sucursal = { id: string; codigo: string; nombre: string };

const initialState: EstadoMovimiento = {};

const TIPOS = [
  { value: "entrada", label: "Entrada (recepción de mercancía)" },
  { value: "salida", label: "Salida" },
  { value: "ajuste_positivo", label: "Ajuste positivo" },
  { value: "ajuste_negativo", label: "Ajuste negativo" },
];

export function MovimientoManualDialog({
  productos,
  sucursales,
}: {
  productos: Producto[];
  sucursales: Sucursal[];
}) {
  const [open, setOpen] = useState(false);
  const [productoId, setProductoId] = useState<string | undefined>();
  const [state, formAction, isPending] = useServerAction(registrarMovimientoManualAction, initialState, () => {
    toast.success("Movimiento registrado y kardex actualizado");
    setOpen(false);
  });
  const unidad = productos.find((p) => p.id === productoId)?.unidad_base;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="touch">
          <PackagePlus className="size-4" />
          Registrar movimiento
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form action={formAction} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Registrar movimiento de inventario</DialogTitle>
            <DialogDescription>
              Todo movimiento genera automáticamente su registro de Kardex. No es posible editar existencias
              directamente.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sucursal_id">Sucursal</Label>
              <Select name="sucursal_id" required>
                <SelectTrigger id="sucursal_id">
                  <SelectValue placeholder="Selecciona una sucursal" />
                </SelectTrigger>
                <SelectContent>
                  {sucursales.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.codigo} — {s.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="producto_id">Producto</Label>
              <Select name="producto_id" value={productoId} onValueChange={setProductoId} required>
                <SelectTrigger id="producto_id">
                  <SelectValue placeholder="Selecciona un producto" />
                </SelectTrigger>
                <SelectContent>
                  {productos.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tipo_movimiento">Tipo de movimiento</Label>
              <Select name="tipo_movimiento" required>
                <SelectTrigger id="tipo_movimiento">
                  <SelectValue placeholder="Selecciona un tipo" />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cantidad">Cantidad {unidad ? `(${unidad})` : ""}</Label>
              <Input id="cantidad" name="cantidad" type="number" min={0} step="any" required />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="motivo">Motivo</Label>
              <Textarea id="motivo" name="motivo" placeholder="Ej. Carga inicial de inventario" required />
            </div>
          </div>

          {state.error && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>
          )}

          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              Registrar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
