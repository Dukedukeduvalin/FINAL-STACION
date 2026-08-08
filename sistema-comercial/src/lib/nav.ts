import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  ShoppingBag,
  ArrowLeftRight,
  Users,
  Truck,
  Bike,
  Wallet,
  BarChart3,
  UserCog,
  Building2,
  Settings,
} from "lucide-react";

import type { RolUsuario } from "@/types/database.types";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: readonly RolUsuario[] | "all";
  implementado: boolean;
};

const TODOS_LOS_ROLES: readonly RolUsuario[] = [
  "admin_general",
  "gerente_sucursal",
  "cajero",
  "almacen",
  "compras",
  "repartidor",
];

// Menú definido por el negocio. Los módulos no implementados aún en esta
// fase se muestran deshabilitados (sin link, con etiqueta "Próximamente")
// para no ocultar la hoja de ruta, pero nunca son botones que simulen
// funcionalidad inexistente.
export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: "all", implementado: true },
  {
    href: "/ventas",
    label: "Ventas",
    icon: ShoppingCart,
    roles: ["admin_general", "gerente_sucursal", "cajero"],
    implementado: true,
  },
  {
    href: "/inventario",
    label: "Inventario",
    icon: Package,
    roles: ["admin_general", "gerente_sucursal", "almacen", "compras"],
    implementado: true,
  },
  { href: "/compras", label: "Compras", icon: ShoppingBag, roles: ["admin_general", "compras"], implementado: false },
  {
    href: "/traspasos",
    label: "Traspasos",
    icon: ArrowLeftRight,
    roles: ["admin_general", "gerente_sucursal", "almacen"],
    implementado: false,
  },
  { href: "/clientes", label: "Clientes", icon: Users, roles: ["admin_general", "gerente_sucursal", "cajero"], implementado: false },
  { href: "/proveedores", label: "Proveedores", icon: Truck, roles: ["admin_general", "compras"], implementado: false },
  { href: "/repartos", label: "Repartos", icon: Bike, roles: ["admin_general", "gerente_sucursal", "repartidor"], implementado: false },
  {
    href: "/caja",
    label: "Caja",
    icon: Wallet,
    roles: ["admin_general", "gerente_sucursal", "cajero"],
    implementado: false,
  },
  { href: "/reportes", label: "Reportes", icon: BarChart3, roles: ["admin_general", "gerente_sucursal"], implementado: false },
  { href: "/usuarios", label: "Usuarios", icon: UserCog, roles: ["admin_general"], implementado: true },
  { href: "/sucursales", label: "Sucursales", icon: Building2, roles: ["admin_general"], implementado: true },
  { href: "/configuracion", label: "Configuración", icon: Settings, roles: ["admin_general"], implementado: false },
];

export function navParaRol(rol: RolUsuario): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles === "all" || item.roles.includes(rol));
}

export { TODOS_LOS_ROLES };
