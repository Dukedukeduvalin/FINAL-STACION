import type { RolUsuario } from "@/types/database.types";

// Espejo en TypeScript de supabase/migrations/0009_seed_roles_permisos.sql.
// Se usa SOLO para decidir qué mostrar en la UI (gating de navegación y
// botones). La autoridad real de acceso a datos es siempre RLS + las
// funciones RPC en Postgres: ocultar algo aquí nunca sustituye a eso.
export const PERMISOS_POR_ROL: Record<RolUsuario, readonly string[]> = {
  admin_general: [
    "ventas.crear",
    "ventas.ver_propias",
    "ventas.ver_sucursal",
    "ventas.ver_todas",
    "caja.abrir_cerrar",
    "inventario.ver_sucursal",
    "inventario.ver_todas",
    "inventario.movimientos.crear",
    "kardex.ver_sucursal",
    "kardex.ver_todas",
    "productos.ver",
    "productos.gestionar",
    "usuarios.gestionar",
    "usuarios.ver_sucursal",
    "sucursales.gestionar",
  ],
  gerente_sucursal: [
    "ventas.ver_sucursal",
    "caja.abrir_cerrar",
    "inventario.ver_sucursal",
    "kardex.ver_sucursal",
    "productos.ver",
    "usuarios.ver_sucursal",
  ],
  cajero: ["ventas.crear", "ventas.ver_propias", "caja.abrir_cerrar", "productos.ver", "inventario.ver_sucursal"],
  almacen: [
    "inventario.ver_sucursal",
    "inventario.movimientos.crear",
    "kardex.ver_sucursal",
    "productos.ver",
  ],
  compras: ["productos.ver", "productos.gestionar", "inventario.ver_todas", "kardex.ver_todas"],
  repartidor: [],
};

export function tienePermiso(rol: RolUsuario, permiso: string): boolean {
  return PERMISOS_POR_ROL[rol]?.includes(permiso) ?? false;
}

export const ETIQUETAS_ROL: Record<RolUsuario, string> = {
  admin_general: "Administrador General",
  gerente_sucursal: "Gerente de Sucursal",
  cajero: "Cajero",
  almacen: "Almacén",
  compras: "Compras",
  repartidor: "Repartidor",
};
