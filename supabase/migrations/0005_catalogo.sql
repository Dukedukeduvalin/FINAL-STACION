-- Fase 1: catálogo compartido por toda la empresa — categorías, productos y
-- presentaciones/unidades de venta con su factor de conversión a la unidad
-- base del producto (soporta venta a granel, ver docs/ARCHITECTURE.md §3.2).

create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  descripcion text,
  activa boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_categorias_updated_at
before update on public.categorias
for each row execute function public.set_updated_at();

create table public.productos (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  nombre text not null,
  descripcion text,
  categoria_id uuid references public.categorias (id),
  unidad_base public.unidad_medida not null,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.productos.unidad_base is 'Unidad en la que se controla el inventario del producto (litro, kilogramo, pieza o unidad). Todas las presentaciones convierten a esta unidad.';

create trigger trg_productos_updated_at
before update on public.productos
for each row execute function public.set_updated_at();

create index productos_categoria_idx on public.productos (categoria_id);

create table public.presentaciones (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos (id) on delete cascade,
  nombre text not null,
  factor_conversion numeric(14, 4) not null check (factor_conversion > 0),
  precio_venta numeric(12, 2) not null check (precio_venta >= 0),
  codigo_barras text,
  activa boolean not null default true,
  created_at timestamptz not null default now(),
  unique (producto_id, nombre)
);

comment on column public.presentaciones.factor_conversion is 'Cantidad, en la unidad_base del producto, que representa una unidad de esta presentación. Ej.: presentación "Garrafa 20L" de un producto con unidad_base=litro => factor_conversion = 20.';

create index presentaciones_producto_idx on public.presentaciones (producto_id);
create unique index presentaciones_codigo_barras_idx on public.presentaciones (codigo_barras) where codigo_barras is not null;

-- ── Auditoría y eventos de outbox para n8n (ver 0004_auditoria_outbox.sql) ─
create trigger trg_auditoria_categorias
after insert or update or delete on public.categorias
for each row execute function public.fn_auditoria();

create trigger trg_auditoria_productos
after insert or update or delete on public.productos
for each row execute function public.fn_auditoria();

create trigger trg_outbox_producto
after insert or update on public.productos
for each row execute function public.fn_outbox_evento('producto.actualizado');

create trigger trg_auditoria_presentaciones
after insert or update or delete on public.presentaciones
for each row execute function public.fn_auditoria();
