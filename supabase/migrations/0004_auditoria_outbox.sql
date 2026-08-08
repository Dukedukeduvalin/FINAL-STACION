-- Fase 1: auditoría genérica + outbox de eventos para consumo futuro de n8n
-- (ver docs/ARCHITECTURE.md §9). Se crean antes que el resto de las tablas de
-- negocio porque las funciones transaccionales (ventas, kardex, turnos)
-- escriben aquí como parte de su misma transacción.

create table public.auditoria (
  id uuid primary key default gen_random_uuid(),
  tabla text not null,
  registro_id uuid,
  accion text not null,
  usuario_id uuid,
  sucursal_id uuid references public.sucursales (id),
  datos_anteriores jsonb,
  datos_nuevos jsonb,
  created_at timestamptz not null default now()
);

comment on table public.auditoria is 'Log genérico de auditoría: quién hizo qué, cuándo y con qué datos. Poblado por triggers y por funciones RPC transaccionales.';

create index auditoria_tabla_registro_idx on public.auditoria (tabla, registro_id);
create index auditoria_created_at_idx on public.auditoria (created_at desc);

create table public.eventos_outbox (
  id uuid primary key default gen_random_uuid(),
  tipo_evento text not null,
  sucursal_id uuid references public.sucursales (id),
  payload jsonb not null,
  procesado boolean not null default false,
  created_at timestamptz not null default now()
);

comment on table public.eventos_outbox is 'Outbox de eventos de dominio (ventas, inventario, productos, sucursales, ...) para que n8n los consuma por polling o Realtime en una fase posterior. No se construyen workflows todavía.';

create index eventos_outbox_pendientes_idx on public.eventos_outbox (procesado, created_at) where procesado = false;
create index eventos_outbox_tipo_idx on public.eventos_outbox (tipo_evento);

revoke insert, update, delete on public.auditoria from authenticated;
revoke insert, update, delete on public.eventos_outbox from authenticated;

-- ── Trigger genérico de auditoría ───────────────────────────────────────────
create or replace function public.fn_auditoria()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.auditoria (tabla, registro_id, accion, usuario_id, datos_anteriores, datos_nuevos)
  values (
    TG_TABLE_NAME,
    case when TG_OP = 'DELETE' then old.id else new.id end,
    TG_TABLE_NAME || '.' || lower(TG_OP),
    auth.uid(),
    case when TG_OP in ('UPDATE', 'DELETE') then to_jsonb(old) else null end,
    case when TG_OP in ('UPDATE', 'INSERT') then to_jsonb(new) else null end
  );
  return coalesce(new, old);
end;
$$;

-- ── Trigger genérico de evento de outbox (para n8n) ────────────────────────
create or replace function public.fn_outbox_evento()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.eventos_outbox (tipo_evento, payload)
  values (TG_ARGV[0], to_jsonb(new));
  return new;
end;
$$;

-- ── Aplicación a tablas ya existentes (sucursales, profiles) ───────────────
create trigger trg_auditoria_sucursales
after insert or update or delete on public.sucursales
for each row execute function public.fn_auditoria();

create trigger trg_outbox_sucursal_creada
after insert on public.sucursales
for each row execute function public.fn_outbox_evento('sucursal.creada');

create trigger trg_auditoria_profiles
after insert or update or delete on public.profiles
for each row execute function public.fn_auditoria();
