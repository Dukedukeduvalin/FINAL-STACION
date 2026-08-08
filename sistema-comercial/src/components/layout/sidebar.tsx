"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Droplets } from "lucide-react";

import { cn } from "@/lib/utils";
import { navParaRol } from "@/lib/nav";
import type { RolUsuario } from "@/types/database.types";

export function Sidebar({ rol }: { rol: RolUsuario }) {
  const pathname = usePathname();
  const items = navParaRol(rol);

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
      <div className="flex h-16 items-center gap-2 px-5">
        <div className="flex size-9 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
          <Droplets className="size-5" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold">Sistema Comercial</p>
          <p className="text-xs text-sidebar-foreground/60">Distribuidora</p>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-2">
        {items.map((item) => {
          const activo = pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.icon;

          if (!item.implementado) {
            return (
              <div
                key={item.href}
                className="flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm text-sidebar-foreground/40"
                aria-disabled="true"
              >
                <span className="flex items-center gap-3">
                  <Icon className="size-4.5" />
                  {item.label}
                </span>
                <span className="rounded-full bg-sidebar-accent px-2 py-0.5 text-[10px] font-medium text-sidebar-foreground/50">
                  Próximamente
                </span>
              </div>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                activo
                  ? "bg-sidebar-primary text-sidebar-primary-foreground"
                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
            >
              <Icon className="size-4.5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
