"use client";

import { useActionState, useEffect } from "react";
import { Loader2, DoorOpen } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { abrirTurnoAction, type EstadoTurnoForm } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

const initialState: EstadoTurnoForm = {};

export function AbrirTurnoForm({
  sucursales,
  sucursalFija,
}: {
  sucursales?: { id: string; codigo: string; nombre: string }[];
  sucursalFija?: { id: string; nombre: string };
}) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(abrirTurnoAction, initialState);

  useEffect(() => {
    if (state.ok) {
      toast.success("Turno abierto");
      router.refresh();
    }
  }, [state.ok, router]);

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader className="items-center text-center">
        <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <DoorOpen className="size-6" />
        </div>
        <CardTitle>Abrir turno de caja</CardTitle>
        <CardDescription>Debes abrir un turno antes de registrar ventas.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-4">
          {sucursalFija ? (
            <input type="hidden" name="sucursal_id" value={sucursalFija.id} />
          ) : (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sucursal_id">Sucursal</Label>
              <Select name="sucursal_id" required>
                <SelectTrigger id="sucursal_id">
                  <SelectValue placeholder="Selecciona una sucursal" />
                </SelectTrigger>
                <SelectContent>
                  {sucursales?.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.codigo} — {s.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {sucursalFija && (
            <p className="text-center text-sm text-muted-foreground">Sucursal: {sucursalFija.nombre}</p>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="monto_apertura">Monto de apertura</Label>
            <Input id="monto_apertura" name="monto_apertura" type="number" min={0} step="0.01" defaultValue={0} required />
          </div>

          {state.error && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>
          )}

          <Button type="submit" size="touch" disabled={isPending}>
            {isPending && <Loader2 className="size-4 animate-spin" />}
            Abrir turno
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
