"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const TABS = [
  { href: "/inventario", label: "Existencias" },
  { href: "/inventario/kardex", label: "Kardex" },
  { href: "/inventario/productos", label: "Productos" },
  { href: "/inventario/categorias", label: "Categorías" },
];

export function InventarioTabs({ mostrarCatalogo }: { mostrarCatalogo: boolean }) {
  const pathname = usePathname();
  const tabs = mostrarCatalogo ? TABS : TABS.filter((t) => !["/inventario/productos", "/inventario/categorias"].includes(t.href));

  return (
    <div className="flex w-full gap-1 overflow-x-auto rounded-lg bg-muted p-1">
      {tabs.map((tab) => {
        const activo = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              activo ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
