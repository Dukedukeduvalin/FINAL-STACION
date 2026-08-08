-- Fase 1: usuarios (profiles 1:1 con auth.users), catálogo de permisos y
-- funciones helper usadas por todas las políticas RLS del sistema.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre_completo text not null,
  telefono text,
  rol public.rol_usuario not null,
  sucursal_id uuid references public.sucursales (id),
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_sucursal_requerida check (
    (rol = 'admin_general' and sucursal_id is null)
    or (rol <> 'admin_general' and sucursal_id is not null)
  )
);

comment on table public.profiles is 'Perfil de negocio de cada usuario de auth.users: define su rol y su sucursal. admin_general no tiene sucursal (ve toda la empresa).';

create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create index profiles_sucursal_idx on public.profiles (sucursal_id);

-- Catálogo de permisos finos y su asignación por rol (fuente de verdad para
-- gating de UI y para lógica de negocio consciente de permisos, p. ej.
-- registrar_movimiento_manual). La autoridad real de datos sigue siendo RLS.
create table public.permisos (
  codigo text primary key,
  modulo text not null,
  descripcion text not null
);

create table public.rol_permisos (
  rol public.rol_usuario not null,
  permiso_codigo text not null references public.permisos (codigo) on delete cascade,
  primary key (rol, permiso_codigo)
);

-- ── Funciones helper (STABLE SECURITY DEFINER) ─────────────────────────────
-- Se ejecutan con los privilegios del dueño de la función (postgres), lo que
-- les permite leer `profiles` sin pasar por sus propias políticas RLS y así
-- evitar recursión. Son la única fuente de verdad que consultan las políticas
-- RLS de todas las demás tablas.

create or replace function public.current_rol()
returns public.rol_usuario
language sql
stable
security definer
set search_path = public
as $$
  select rol from public.profiles where id = auth.uid();
$$;

create or replace function public.current_sucursal()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select sucursal_id from public.profiles where id = auth.uid();
$$;

create or replace function public.es_admin_general()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select rol from public.profiles where id = auth.uid()) = 'admin_general', false);
$$;

create or replace function public.tiene_acceso_sucursal(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.es_admin_general() or public.current_sucursal() = target;
$$;

create or replace function public.tiene_permiso(p_codigo text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.es_admin_general() or exists (
    select 1
    from public.rol_permisos rp
    where rp.rol = public.current_rol()
      and rp.permiso_codigo = p_codigo
  );
$$;
