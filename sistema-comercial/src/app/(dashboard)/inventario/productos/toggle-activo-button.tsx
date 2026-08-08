"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { cambiarEstadoProductoAction } from "./actions";
import { Switch } from "@/components/ui/switch";

export function ToggleActivoButton({ id, activo }: { id: string; activo: boolean }) {
  const [isPending, startTransition] = useTransition();

  return (
    <Switch
      checked={activo}
      disabled={isPending}
      onCheckedChange={(checked) => {
        startTransition(async () => {
          try {
            await cambiarEstadoProductoAction(id, checked);
            toast.success(checked ? "Producto activado" : "Producto desactivado");
          } catch {
            toast.error("No fue posible actualizar el producto");
          }
        });
      }}
    />
  );
}
