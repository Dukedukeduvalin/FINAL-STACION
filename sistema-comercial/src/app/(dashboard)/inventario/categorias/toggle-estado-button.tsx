"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { cambiarEstadoCategoriaAction } from "./actions";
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
            await cambiarEstadoCategoriaAction(id, checked);
            toast.success(checked ? "Categoría activada" : "Categoría desactivada");
          } catch {
            toast.error("No fue posible actualizar el estado");
          }
        });
      }}
    />
  );
}
