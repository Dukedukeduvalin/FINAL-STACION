-- Fase 1: sucursales. Toda la operación multisucursal cuelga de esta tabla.

create table public.sucursales (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  direccion text,
  telefono text,
  activa boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.sucursales is 'Sucursales de la distribuidora. El sistema soporta agregar más de las 4 iniciales sin cambios de esquema.';

create trigger trg_sucursales_updated_at
before update on public.sucursales
for each row execute function public.set_updated_at();
