import type { ReactNode } from "react";

import { requireProfile } from "@/lib/session";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const perfil = await requireProfile();

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-muted/30">
      <Sidebar rol={perfil.rol} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar rol={perfil.rol} nombreCompleto={perfil.nombre_completo} sucursalNombre={perfil.sucursal_nombre} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
