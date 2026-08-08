"use client";

import { useState, useTransition } from "react";
import { Layers, Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { eliminarPresentacionAction, cambiarEstadoPresentacionAction } from "./actions";
import { PresentacionFormDialog } from "./presentacion-form-dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { Database } from "@/types/database.types";

type Presentacion = Database["public"]["Tables"]["presentaciones"]["Row"];

export function PresentacionesDialog({
  productoId,
  productoNombre,
  unidadBase,
  presentaciones,
}: {
  productoId: string;
  productoNombre: string;
  unidadBase: string;
  presentaciones: Presentacion[];
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Presentaciones">
          <Layers className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Presentaciones — {productoNombre}</DialogTitle>
          <DialogDescription>
            Cada presentación convierte a la unidad base ({unidadBase}) mediante su factor de conversión.
          </DialogDescription>
        </DialogHeader>

        <div className="flex justify-end">
          <PresentacionFormDialog
            productoId={productoId}
            unidadBase={unidadBase}
            trigger={
              <Button size="sm">
                <Plus className="size-4" />
                Agregar presentación
              </Button>
            }
          />
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead className="text-right">Factor</TableHead>
              <TableHead className="text-right">Precio</TableHead>
              <TableHead>Activa</TableHead>
              <TableHead className="w-20" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {presentaciones.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium">{p.nombre}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatNumber(p.factor_conversion)} {unidadBase}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatCurrency(p.precio_venta)}</TableCell>
                <TableCell>
                  <Switch
                    checked={p.activa}
                    disabled={isPending}
                    onCheckedChange={(checked) => {
                      startTransition(async () => {
                        try {
                          await cambiarEstadoPresentacionAction(p.id, checked);
                        } catch {
                          toast.error("No fue posible actualizar la presentación");
                        }
                      });
                    }}
                  />
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <PresentacionFormDialog
                      productoId={productoId}
                      unidadBase={unidadBase}
                      presentacion={p}
                      trigger={
                        <Button variant="ghost" size="icon" aria-label="Editar presentación">
                          <Pencil className="size-4" />
                        </Button>
                      }
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Eliminar presentación"
                      disabled={isPending}
                      onClick={() => {
                        startTransition(async () => {
                          try {
                            await eliminarPresentacionAction(p.id);
                            toast.success("Presentación eliminada");
                          } catch (e) {
                            toast.error(e instanceof Error ? e.message : "No fue posible eliminar");
                          }
                        });
                      }}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {presentaciones.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-6 text-center text-muted-foreground">
                  Este producto todavía no tiene presentaciones.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </DialogContent>
    </Dialog>
  );
}
