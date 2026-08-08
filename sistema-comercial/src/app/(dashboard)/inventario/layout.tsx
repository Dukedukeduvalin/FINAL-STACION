import type { ReactNode } from "react";

import { requireProfile } from "@/lib/session";
import { InventarioTabs } from "./inventario-tabs";

export default async function InventarioLayout({ children }: { children: ReactNode }) {
  const perfil = await requireProfile(["admin_general", "gerente_sucursal", "almacen", "compras"]);
  const mostrarCatalogo = perfil.rol === "admin_general" || perfil.rol === "compras";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Inventario</h1>
        <p className="text-sm text-muted-foreground">
          Existencias por sucursal, kardex y catálogo de productos.
        </p>
      </div>
      <InventarioTabs mostrarCatalogo={mostrarCatalogo} />
      {children}
    </div>
  );
}
