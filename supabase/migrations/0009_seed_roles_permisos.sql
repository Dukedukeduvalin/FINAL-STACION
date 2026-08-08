-- Fase 1: catálogo de permisos finos y su matriz por rol. Esto NO es data
-- ficticia de negocio (no hay sucursales/productos/usuarios de ejemplo): es
-- metadata estructural del sistema, igual que los ENUM de rol.

insert into public.permisos (codigo, modulo, descripcion) values
  ('ventas.crear', 'ventas', 'Registrar ventas en el punto de venta'),
  ('ventas.ver_propias', 'ventas', 'Ver únicamente las ventas propias'),
  ('ventas.ver_sucursal', 'ventas', 'Ver las ventas de su sucursal'),
  ('ventas.ver_todas', 'ventas', 'Ver las ventas de todas las sucursales'),
  ('caja.abrir_cerrar', 'caja', 'Abrir y cerrar turno de caja'),
  ('inventario.ver_sucursal', 'inventario', 'Ver el inventario de su sucursal'),
  ('inventario.ver_todas', 'inventario', 'Ver el inventario de todas las sucursales'),
  ('inventario.movimientos.crear', 'inventario', 'Registrar movimientos manuales de inventario (entradas/salidas/ajustes)'),
  ('kardex.ver_sucursal', 'inventario', 'Ver el kardex de su sucursal'),
  ('kardex.ver_todas', 'inventario', 'Ver el kardex de todas las sucursales'),
  ('productos.ver', 'catalogo', 'Ver el catálogo de productos, categorías y presentaciones'),
  ('productos.gestionar', 'catalogo', 'Crear/editar productos, categorías y presentaciones'),
  ('usuarios.gestionar', 'usuarios', 'Crear/editar/desactivar usuarios y asignar rol/sucursal'),
  ('usuarios.ver_sucursal', 'usuarios', 'Ver el personal asignado a su sucursal'),
  ('sucursales.gestionar', 'sucursales', 'Crear/editar sucursales')
on conflict (codigo) do nothing;

-- admin_general: todos los permisos (además, es_admin_general() ya le da
-- acceso total en RLS y en tiene_permiso(); se siembra explícito para que la
-- UI pueda leer la matriz igual que para el resto de los roles).
insert into public.rol_permisos (rol, permiso_codigo)
select 'admin_general', codigo from public.permisos
on conflict do nothing;

insert into public.rol_permisos (rol, permiso_codigo) values
  ('gerente_sucursal', 'ventas.ver_sucursal'),
  ('gerente_sucursal', 'caja.abrir_cerrar'),
  ('gerente_sucursal', 'inventario.ver_sucursal'),
  ('gerente_sucursal', 'kardex.ver_sucursal'),
  ('gerente_sucursal', 'productos.ver'),
  ('gerente_sucursal', 'usuarios.ver_sucursal'),

  ('cajero', 'ventas.crear'),
  ('cajero', 'ventas.ver_propias'),
  ('cajero', 'caja.abrir_cerrar'),
  ('cajero', 'productos.ver'),
  ('cajero', 'inventario.ver_sucursal'),

  ('almacen', 'inventario.ver_sucursal'),
  ('almacen', 'inventario.movimientos.crear'),
  ('almacen', 'kardex.ver_sucursal'),
  ('almacen', 'productos.ver'),

  ('compras', 'productos.ver'),
  ('compras', 'productos.gestionar'),
  ('compras', 'inventario.ver_todas'),
  ('compras', 'kardex.ver_todas')
on conflict do nothing;

-- repartidor: sin permisos de Fase 1 (su módulo de Repartos es Fase 4).
