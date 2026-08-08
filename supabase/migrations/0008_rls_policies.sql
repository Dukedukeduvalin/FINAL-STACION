-- Fase 1: políticas RLS. RLS habilitado en TODAS las tablas de negocio,
-- sin policy = sin acceso (fail closed). Ver docs/ARCHITECTURE.md §5.

-- ── sucursales ───────────────────────────────────────────────────────────
alter table public.sucursales enable row level security;

create policy sucursales_select_autenticados on public.sucursales
for select
using (auth.role() = 'authenticated');

create policy sucursales_admin_escritura on public.sucursales
for all
using (public.es_admin_general())
with check (public.es_admin_general());

-- ── profiles ─────────────────────────────────────────────────────────────
-- Sin policy de INSERT/UPDATE/DELETE para `authenticated`: la gestión de
-- usuarios ocurre exclusivamente vía Route Handler con la Service Role key
-- (que bypassa RLS), en una operación atómica junto con auth.admin.createUser.
alter table public.profiles enable row level security;

create policy profiles_select_propio on public.profiles
for select
using (id = auth.uid());

create policy profiles_select_admin on public.profiles
for select
using (public.es_admin_general());

create policy profiles_select_gerente_sucursal on public.profiles
for select
using (
  public.current_rol() = 'gerente_sucursal'
  and sucursal_id = public.current_sucursal()
);

-- ── permisos / rol_permisos ─────────────────────────────────────────────
alter table public.permisos enable row level security;
alter table public.rol_permisos enable row level security;

create policy permisos_select_autenticados on public.permisos
for select
using (auth.role() = 'authenticated');

create policy permisos_admin_escritura on public.permisos
for all
using (public.es_admin_general())
with check (public.es_admin_general());

create policy rol_permisos_select_autenticados on public.rol_permisos
for select
using (auth.role() = 'authenticated');

create policy rol_permisos_admin_escritura on public.rol_permisos
for all
using (public.es_admin_general())
with check (public.es_admin_general());

-- ── categorias / productos / presentaciones ─────────────────────────────
-- Catálogo visible para toda la empresa; gestionado por admin_general y compras.
alter table public.categorias enable row level security;
alter table public.productos enable row level security;
alter table public.presentaciones enable row level security;

create policy categorias_select_autenticados on public.categorias
for select using (auth.role() = 'authenticated');

create policy categorias_gestion on public.categorias
for all
using (public.current_rol() in ('admin_general', 'compras'))
with check (public.current_rol() in ('admin_general', 'compras'));

create policy productos_select_autenticados on public.productos
for select using (auth.role() = 'authenticated');

create policy productos_gestion on public.productos
for all
using (public.current_rol() in ('admin_general', 'compras'))
with check (public.current_rol() in ('admin_general', 'compras'));

create policy presentaciones_select_autenticados on public.presentaciones
for select using (auth.role() = 'authenticated');

create policy presentaciones_gestion on public.presentaciones
for all
using (public.current_rol() in ('admin_general', 'compras'))
with check (public.current_rol() in ('admin_general', 'compras'));

-- ── inventario ───────────────────────────────────────────────────────────
-- Sólo SELECT para `authenticated`; toda escritura vía funciones RPC (ya se
-- revocó INSERT/UPDATE/DELETE en 0006_inventario_kardex.sql).
alter table public.inventario enable row level security;

create policy inventario_select on public.inventario
for select
using (public.tiene_acceso_sucursal(sucursal_id));

-- ── kardex_movimientos ───────────────────────────────────────────────────
alter table public.kardex_movimientos enable row level security;

create policy kardex_select on public.kardex_movimientos
for select
using (
  public.current_rol() in ('admin_general', 'gerente_sucursal', 'almacen')
  and public.tiene_acceso_sucursal(sucursal_id)
);

-- ── caja_turnos ──────────────────────────────────────────────────────────
alter table public.caja_turnos enable row level security;

create policy caja_turnos_select on public.caja_turnos
for select
using (
  (
    public.current_rol() in ('admin_general', 'gerente_sucursal')
    and public.tiene_acceso_sucursal(sucursal_id)
  )
  or usuario_id = auth.uid()
);

-- ── ventas / venta_partidas / pagos ──────────────────────────────────────
-- Escritura únicamente vía public.registrar_venta (ya se revocó INSERT/
-- UPDATE/DELETE de `authenticated` en 0007_caja_ventas.sql).
alter table public.ventas enable row level security;
alter table public.venta_partidas enable row level security;
alter table public.pagos enable row level security;

create policy ventas_select_sucursal on public.ventas
for select
using (
  public.current_rol() in ('admin_general', 'gerente_sucursal')
  and public.tiene_acceso_sucursal(sucursal_id)
);

create policy ventas_select_propias on public.ventas
for select
using (usuario_id = auth.uid());

create policy venta_partidas_select on public.venta_partidas
for select
using (
  exists (
    select 1 from public.ventas v
    where v.id = venta_partidas.venta_id
      and (
        (
          public.current_rol() in ('admin_general', 'gerente_sucursal')
          and public.tiene_acceso_sucursal(v.sucursal_id)
        )
        or v.usuario_id = auth.uid()
      )
  )
);

create policy pagos_select on public.pagos
for select
using (
  exists (
    select 1 from public.ventas v
    where v.id = pagos.venta_id
      and (
        (
          public.current_rol() in ('admin_general', 'gerente_sucursal')
          and public.tiene_acceso_sucursal(v.sucursal_id)
        )
        or v.usuario_id = auth.uid()
      )
  )
);

-- ── auditoria / eventos_outbox ───────────────────────────────────────────
-- Sólo lectura para admin_general; se escriben desde triggers/funciones
-- SECURITY DEFINER, no desde el cliente (ya revocado INSERT/UPDATE/DELETE).
alter table public.auditoria enable row level security;
alter table public.eventos_outbox enable row level security;

create policy auditoria_select_admin on public.auditoria
for select
using (public.es_admin_general());

create policy eventos_outbox_select_admin on public.eventos_outbox
for select
using (public.es_admin_general());
