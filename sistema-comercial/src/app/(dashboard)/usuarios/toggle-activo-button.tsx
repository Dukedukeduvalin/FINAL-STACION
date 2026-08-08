"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { cambiarActivoUsuarioAction } from "./actions";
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
            await cambiarActivoUsuarioAction(id, checked);
            toast.success(checked ? "Usuario activado" : "Usuario desactivado");
          } catch {
            toast.error("No fue posible actualizar el estado");
          }
        });
      }}
    />
  );
}
