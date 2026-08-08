-- Fase 1: inventario por sucursal + kardex, con integridad garantizada a
-- nivel de base de datos (ver docs/ARCHITECTURE.md §6).
--
-- `inventario` e `kardex_movimientos` NO admiten INSERT/UPDATE/DELETE desde
-- el rol `authenticated`: toda escritura pasa por public.aplicar_movimiento_kardex,
-- que actualiza el saldo y registra el kardex en la MISMA transacción.

create table public.inventario (
  producto_id uuid not null references public.productos (id),
  sucursal_id uuid not null references public.sucursales (id),
  cantidad numeric(14, 4) not null default 0 check (cantidad >= 0),
  updated_at timestamptz not null default now(),
  primary key (producto_id, sucursal_id)
);

comment on table public.inventario is 'Existencia (en unidad_base del producto) de cada producto en cada sucursal. Ej.: Cloro en Sucursal 1 = 20 L. Nunca se escribe directamente: usar public.aplicar_movimiento_kardex.';

create index inventario_sucursal_idx on public.inventario (sucursal_id);

create table public.kardex_movimientos (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos (id),
  sucursal_id uuid not null references public.sucursales (id),
  tipo_movimiento public.tipo_movimiento_kardex not null,
  cantidad numeric(14, 4) not null check (cantidad > 0),
  saldo_anterior numeric(14, 4) not null,
  saldo_nuevo numeric(14, 4) not null,
  referencia_tipo text,
  referencia_id uuid,
  usuario_id uuid not null references public.profiles (id),
  motivo text,
  created_at timestamptz not null default now()
);

comment on table public.kardex_movimientos is 'Bitácora append-only de todo movimiento de inventario. Toda fila de inventario modificada tiene su movimiento correspondiente aquí.';

create index kardex_producto_sucursal_idx on public.kardex_movimientos (producto_id, sucursal_id, created_at desc);
create index kardex_referencia_idx on public.kardex_movimientos (referencia_tipo, referencia_id);

revoke insert, update, delete on public.inventario from authenticated;
revoke insert, update, delete on public.kardex_movimientos from authenticated;

-- ── Núcleo de integridad de inventario ──────────────────────────────────────
create or replace function public.aplicar_movimiento_kardex(
  p_producto_id uuid,
  p_sucursal_id uuid,
  p_tipo_movimiento public.tipo_movimiento_kardex,
  p_cantidad numeric,
  p_referencia_tipo text,
  p_referencia_id uuid,
  p_usuario_id uuid,
  p_motivo text default null
)
returns public.kardex_movimientos
language plpgsql
security definer
set search_path = public
as $$
declare
  v_saldo_anterior numeric(14, 4);
  v_saldo_nuevo numeric(14, 4);
  v_es_entrada boolean;
  v_movimiento public.kardex_movimientos;
begin
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'La cantidad del movimiento debe ser mayor a cero';
  end if;

  v_es_entrada := p_tipo_movimiento in ('entrada', 'ajuste_positivo', 'traspaso_entrada', 'devolucion');

  -- Garantiza que exista la fila (producto nuevo en la sucursal) y la bloquea
  -- para evitar condiciones de carrera entre ventas/movimientos concurrentes.
  insert into public.inventario (producto_id, sucursal_id, cantidad)
  values (p_producto_id, p_sucursal_id, 0)
  on conflict (producto_id, sucursal_id) do nothing;

  select cantidad into v_saldo_anterior
  from public.inventario
  where producto_id = p_producto_id and sucursal_id = p_sucursal_id
  for update;

  if v_es_entrada then
    v_saldo_nuevo := v_saldo_anterior + p_cantidad;
  else
    v_saldo_nuevo := v_saldo_anterior - p_cantidad;
    if v_saldo_nuevo < 0 then
      raise exception 'Stock insuficiente en la sucursal: disponible %, requerido %', v_saldo_anterior, p_cantidad;
    end if;
  end if;

  update public.inventario
  set cantidad = v_saldo_nuevo, updated_at = now()
  where producto_id = p_producto_id and sucursal_id = p_sucursal_id;

  insert into public.kardex_movimientos (
    producto_id, sucursal_id, tipo_movimiento, cantidad,
    saldo_anterior, saldo_nuevo, referencia_tipo, referencia_id, usuario_id, motivo
  ) values (
    p_producto_id, p_sucursal_id, p_tipo_movimiento, p_cantidad,
    v_saldo_anterior, v_saldo_nuevo, p_referencia_tipo, p_referencia_id, p_usuario_id, p_motivo
  )
  returning * into v_movimiento;

  return v_movimiento;
end;
$$;

revoke execute on function public.aplicar_movimiento_kardex(
  uuid, uuid, public.tipo_movimiento_kardex, numeric, text, uuid, uuid, text
) from public;

-- ── Movimiento manual (Almacén/Admin): entradas, salidas y ajustes ─────────
create or replace function public.registrar_movimiento_manual(
  p_producto_id uuid,
  p_sucursal_id uuid,
  p_tipo_movimiento public.tipo_movimiento_kardex,
  p_cantidad numeric,
  p_motivo text
)
returns public.kardex_movimientos
language plpgsql
security definer
set search_path = public
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_movimiento public.kardex_movimientos;
begin
  if v_usuario_id is null then
    raise exception 'No autenticado';
  end if;

  if not public.tiene_permiso('inventario.movimientos.crear') then
    raise exception 'No tiene permiso para registrar movimientos de inventario';
  end if;

  if not public.tiene_acceso_sucursal(p_sucursal_id) then
    raise exception 'No tiene acceso a la sucursal indicada';
  end if;

  if p_tipo_movimiento not in ('entrada', 'salida', 'ajuste_positivo', 'ajuste_negativo') then
    raise exception 'El tipo de movimiento % no puede registrarse manualmente', p_tipo_movimiento;
  end if;

  if p_motivo is null or length(trim(p_motivo)) = 0 then
    raise exception 'El motivo del movimiento es obligatorio';
  end if;

  v_movimiento := public.aplicar_movimiento_kardex(
    p_producto_id, p_sucursal_id, p_tipo_movimiento, p_cantidad,
    'ajuste_manual', null, v_usuario_id, p_motivo
  );

  insert into public.eventos_outbox (tipo_evento, sucursal_id, payload)
  values ('inventario.movimiento', p_sucursal_id, to_jsonb(v_movimiento));

  return v_movimiento;
end;
$$;

revoke execute on function public.registrar_movimiento_manual(
  uuid, uuid, public.tipo_movimiento_kardex, numeric, text
) from public;
grant execute on function public.registrar_movimiento_manual(
  uuid, uuid, public.tipo_movimiento_kardex, numeric, text
) to authenticated;
