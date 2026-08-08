"use client";

import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, Droplets } from "lucide-react";

import { signInAction, type EstadoLogin } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

const initialState: EstadoLogin = {};

export function LoginForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/dashboard";
  const [state, formAction, isPending] = useActionState(signInAction, initialState);

  return (
    <Card className="w-full max-w-sm py-8">
      <CardHeader className="items-center gap-3 text-center">
        <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Droplets className="size-6" />
        </div>
        <div>
          <h1 className="text-lg font-semibold">Sistema Comercial</h1>
          <p className="text-sm text-muted-foreground">Distribuidora — acceso multisucursal</p>
        </div>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-4">
          <input type="hidden" name="next" value={next} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Correo</Label>
            <Input id="email" name="email" type="email" autoComplete="username" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">Contraseña</Label>
            <Input id="password" name="password" type="password" autoComplete="current-password" required />
          </div>
          {state.error && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {state.error}
            </p>
          )}
          <Button type="submit" size="touch" disabled={isPending} className="mt-2">
            {isPending && <Loader2 className="size-4 animate-spin" />}
            Iniciar sesión
          </Button>
        </form>
        <p className="mt-6 text-center text-xs text-muted-foreground">
          El acceso se crea desde el módulo de Usuarios. Si no tiene cuenta, contacte al
          Administrador General de su sucursal.
        </p>
      </CardContent>
    </Card>
  );
}
