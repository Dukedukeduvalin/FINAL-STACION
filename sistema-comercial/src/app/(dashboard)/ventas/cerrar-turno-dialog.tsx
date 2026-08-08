"use client";

import { useState } from "react";
import { Loader2, DoorClosed } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { cerrarTurnoAction, type EstadoTurnoForm } from "./actions";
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

const initialState: EstadoTurnoForm = {};

export function CerrarTurnoDialog({ turnoId }: { turnoId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useServerAction(cerrarTurnoAction, initialState, () => {
    toast.success("Turno cerrado");
    setOpen(false);
    router.refresh();
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <DoorClosed className="size-4" />
          Cerrar turno
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form action={formAction} className="flex flex-col gap-4">
          <input type="hidden" name="turno_id" value={turnoId} />
          <DialogHeader>
            <DialogTitle>Cerrar turno de caja</DialogTitle>
            <DialogDescription>Captura el monto contado en caja al cierre.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="monto_cierre">Monto de cierre</Label>
            <Input id="monto_cierre" name="monto_cierre" type="number" min={0} step="0.01" required />
          </div>
          {state.error && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              Cerrar turno
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
