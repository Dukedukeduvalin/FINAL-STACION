"use client";

import Link from "next/link";
import { Menu, LogOut, Building2 } from "lucide-react";

import { signOutAction } from "@/app/(auth)/login/actions";
import { navParaRol } from "@/lib/nav";
import { ETIQUETAS_ROL } from "@/lib/permisos";
import type { RolUsuario } from "@/types/database.types";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function iniciales(nombre: string) {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function Topbar({
  rol,
  nombreCompleto,
  sucursalNombre,
}: {
  rol: RolUsuario;
  nombreCompleto: string;
  sucursalNombre: string | null;
}) {
  const items = navParaRol(rol);

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b bg-background px-4 md:px-6">
      <div className="flex items-center gap-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" className="md:hidden">
              <Menu className="size-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            {items
              .filter((item) => item.implementado)
              .map((item) => (
                <DropdownMenuItem key={item.href} asChild>
                  <Link href={item.href}>
                    <item.icon className="size-4" />
                    {item.label}
                  </Link>
                </DropdownMenuItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <Badge variant="secondary" className="hidden gap-1.5 py-1.5 sm:flex">
          <Building2 className="size-3.5" />
          {sucursalNombre ?? "Todas las sucursales"}
        </Badge>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 outline-none hover:bg-accent">
            <Avatar>
              <AvatarFallback>{iniciales(nombreCompleto)}</AvatarFallback>
            </Avatar>
            <div className="hidden text-left leading-tight sm:block">
              <p className="text-sm font-medium">{nombreCompleto}</p>
              <p className="text-xs text-muted-foreground">{ETIQUETAS_ROL[rol]}</p>
            </div>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>
            {nombreCompleto}
            <p className="font-normal text-muted-foreground">{ETIQUETAS_ROL[rol]}</p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => {
              void signOutAction();
            }}
          >
            <LogOut className="size-4" />
            Cerrar sesión
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
