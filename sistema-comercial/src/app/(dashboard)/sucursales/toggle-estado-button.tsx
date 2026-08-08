"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { cambiarEstadoSucursalAction } from "./actions";
import { Switch } from "@/components/ui/switch";

export function ToggleEstadoButton({ id, activa }: { id: string; activa: boolean }) {
  const [isPending, startTransition] = useTransition();

  return (
    <Switch
      checked={activa}
      disabled={isPending}
      onCheckedChange={(checked) => {
        startTransition(async () => {
          try {
            await cambiarEstadoSucursalAction(id, checked);
            toast.success(checked ? "Sucursal activada" : "Sucursal desactivada");
          } catch {
            toast.error("No fue posible actualizar el estado");
          }
        });
      }}
    />
  );
}
