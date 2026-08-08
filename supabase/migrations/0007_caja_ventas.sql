-- Fase 1: caja (turnos), ventas, partidas y pagos. El punto de venta pasa
-- SIEMPRE por public.registrar_venta, que ejecuta VENTA + PARTIDAS + PAGO +
-- DESCUENTO DE INVENTARIO + KARDEX + AUDITORÍA en una única transacción
-- atómica (ver docs/ARCHITECTURE.md §7). Si cualquier paso falla, toda la
-- venta se revierte: no puede quedar una venta incompleta.

create table public.caja_turnos (
  id uuid primary key default gen_random_uuid(),
  sucursal_id uuid not null references public.sucursales (id),
  usuario_id uuid not null references public.profiles (id),
  fecha_apertura timestamptz not null default now(),
  monto_apertura numeric(12, 2) not null default 0 check (monto_apertura >= 0),
  fecha_cierre timestamptz,
  monto_cierre numeric(12, 2) check (monto_cierre is null or monto_cierre >= 0),
  estado public.estado_turno not null default 'abierto'
);

comment on table public.caja_turnos is 'Turno de caja de un cajero en una sucursal. Toda venta debe registrarse dentro de un turno abierto.';

create unique index caja_turnos_usuario_abierto_idx on public.caja_turnos (usuario_id) where estado = 'abierto';
create index caja_turnos_sucursal_idx on public.caja_turnos (sucursal_id, fecha_apertura desc);

revoke insert, update, delete on public.caja_turnos from authenticated;

create sequence public.ventas_folio_seq;

create table public.ventas (
  id uuid primary key default gen_random_uuid(),
  folio text not null unique,
  sucursal_id uuid not null references public.sucursales (id),
  usuario_id uuid not null references public.profiles (id),
  turno_id uuid not null references public.caja_turnos (id),
  subtotal numeric(12, 2) not null default 0,
  descuento numeric(12, 2) not null default 0,
  total numeric(12, 2) not null default 0,
  vuelto numeric(12, 2) not null default 0,
  estado public.estado_venta not null default 'completada',
  created_at timestamptz not null default now()
);

create index ventas_sucursal_idx on public.ventas (sucursal_id, created_at desc);
create index ventas_usuario_idx on public.ventas (usuario_id, created_at desc);
create index ventas_turno_idx on public.ventas (turno_id);

create table public.venta_partidas (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid not null references public.ventas (id) on delete cascade,
  producto_id uuid not null references public.productos (id),
  presentacion_id uuid not null references public.presentaciones (id),
  cantidad_presentacion numeric(14, 4) not null check (cantidad_presentacion > 0),
  factor_conversion_aplicado numeric(14, 4) not null check (factor_conversion_aplicado > 0),
  cantidad_unidad_base numeric(14, 4) not null check (cantidad_unidad_base > 0),
  precio_unitario numeric(12, 2) not null check (precio_unitario >= 0),
  subtotal numeric(12, 2) not null check (subtotal >= 0)
);

create index venta_partidas_venta_idx on public.venta_partidas (venta_id);
create index venta_partidas_producto_idx on public.venta_partidas (producto_id);

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid not null references public.ventas (id) on delete cascade,
  metodo_pago public.metodo_pago not null,
  monto numeric(12, 2) not null check (monto > 0),
  referencia text,
  created_at timestamptz not null default now()
);

create index pagos_venta_idx on public.pagos (venta_id);

revoke insert, update, delete on public.ventas from authenticated;
revoke insert, update, delete on public.venta_partidas from authenticated;
revoke insert, update, delete on public.pagos from authenticated;

-- ── Apertura / cierre de turno ──────────────────────────────────────────────
create or replace function public.abrir_turno(
  p_sucursal_id uuid,
  p_monto_apertura numeric default 0
)
returns public.caja_turnos
language plpgsql
security definer
set search_path = public
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_rol public.rol_usuario;
  v_turno public.caja_turnos;
begin
  if v_usuario_id is null then
    raise exception 'No autenticado';
  end if;

  v_rol := public.current_rol();
  if v_rol not in ('cajero', 'gerente_sucursal', 'admin_general') then
    raise exception 'El rol % no puede abrir un turno de caja', v_rol;
  end if;

  if not public.tiene_acceso_sucursal(p_sucursal_id) then
    raise exception 'No tiene acceso a la sucursal indicada';
  end if;

  if coalesce(p_monto_apertura, 0) < 0 then
    raise exception 'El monto de apertura no puede ser negativo';
  end if;

  if exists (
    select 1 from public.caja_turnos
    where usuario_id = v_usuario_id and estado = 'abierto'
  ) then
    raise exception 'Ya existe un turno de caja abierto para este usuario';
  end if;

  insert into public.caja_turnos (sucursal_id, usuario_id, monto_apertura, estado)
  values (p_sucursal_id, v_usuario_id, coalesce(p_monto_apertura, 0), 'abierto')
  returning * into v_turno;

  insert into public.auditoria (tabla, registro_id, accion, usuario_id, sucursal_id, datos_nuevos)
  values ('caja_turnos', v_turno.id, 'turno.abierto', v_usuario_id, p_sucursal_id, to_jsonb(v_turno));

  return v_turno;
end;
$$;

revoke execute on function public.abrir_turno(uuid, numeric) from public;
grant execute on function public.abrir_turno(uuid, numeric) to authenticated;

create or replace function public.cerrar_turno(
  p_turno_id uuid,
  p_monto_cierre numeric
)
returns public.caja_turnos
language plpgsql
security definer
set search_path = public
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_rol public.rol_usuario;
  v_turno public.caja_turnos;
begin
  if v_usuario_id is null then
    raise exception 'No autenticado';
  end if;

  v_rol := public.current_rol();

  select * into v_turno from public.caja_turnos where id = p_turno_id for update;
  if v_turno is null then
    raise exception 'Turno de caja no encontrado';
  end if;
  if v_turno.estado <> 'abierto' then
    raise exception 'El turno de caja ya está cerrado';
  end if;
  if v_rol = 'cajero' and v_turno.usuario_id <> v_usuario_id then
    raise exception 'No puede cerrar el turno de otro cajero';
  end if;
  if v_rol not in ('cajero', 'gerente_sucursal', 'admin_general') then
    raise exception 'El rol % no puede cerrar un turno de caja', v_rol;
  end if;
  if p_monto_cierre is null or p_monto_cierre < 0 then
    raise exception 'El monto de cierre no puede ser negativo';
  end if;

  update public.caja_turnos
  set estado = 'cerrado', monto_cierre = p_monto_cierre, fecha_cierre = now()
  where id = p_turno_id
  returning * into v_turno;

  insert into public.auditoria (tabla, registro_id, accion, usuario_id, sucursal_id, datos_nuevos)
  values ('caja_turnos', v_turno.id, 'turno.cerrado', v_usuario_id, v_turno.sucursal_id, to_jsonb(v_turno));

  return v_turno;
end;
$$;

revoke execute on function public.cerrar_turno(uuid, numeric) from public;
grant execute on function public.cerrar_turno(uuid, numeric) to authenticated;

-- ── Venta transaccional (POS) ───────────────────────────────────────────────
-- p_items: [{ "producto_id": uuid, "presentacion_id": uuid, "cantidad_presentacion": numeric }, ...]
-- p_pagos: [{ "metodo_pago": "efectivo"|"tarjeta"|"transferencia", "monto": numeric, "referencia": text|null }, ...]
create or replace function public.registrar_venta(
  p_sucursal_id uuid,
  p_turno_id uuid,
  p_items jsonb,
  p_pagos jsonb,
  p_descuento numeric default 0
)
returns public.ventas
language plpgsql
security definer
set search_path = public
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_rol public.rol_usuario;
  v_turno public.caja_turnos;
  v_item jsonb;
  v_pago jsonb;
  v_producto_id uuid;
  v_producto_activo boolean;
  v_presentacion record;
  v_cantidad_presentacion numeric;
  v_cantidad_base numeric;
  v_subtotal_partida numeric;
  v_subtotal numeric := 0;
  v_total numeric;
  v_suma_pagos numeric := 0;
  v_folio text;
  v_venta public.ventas;
begin
  if v_usuario_id is null then
    raise exception 'No autenticado';
  end if;

  v_rol := public.current_rol();
  if v_rol is null then
    raise exception 'Usuario sin perfil válido';
  end if;
  if v_rol not in ('cajero', 'gerente_sucursal', 'admin_general') then
    raise exception 'El rol % no puede registrar ventas', v_rol;
  end if;

  if not public.tiene_acceso_sucursal(p_sucursal_id) then
    raise exception 'No tiene acceso a la sucursal indicada';
  end if;

  select * into v_turno from public.caja_turnos where id = p_turno_id for update;
  if v_turno is null then
    raise exception 'Turno de caja no encontrado';
  end if;
  if v_turno.estado <> 'abierto' then
    raise exception 'El turno de caja no está abierto';
  end if;
  if v_turno.sucursal_id <> p_sucursal_id then
    raise exception 'El turno no pertenece a la sucursal indicada';
  end if;
  if v_rol = 'cajero' and v_turno.usuario_id <> v_usuario_id then
    raise exception 'El turno no pertenece al cajero autenticado';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La venta debe tener al menos una partida';
  end if;

  if p_pagos is null or jsonb_typeof(p_pagos) <> 'array' or jsonb_array_length(p_pagos) = 0 then
    raise exception 'La venta debe registrar al menos un pago';
  end if;

  v_folio := (select codigo from public.sucursales where id = p_sucursal_id)
    || '-' || to_char(now(), 'YYYYMMDD') || '-' || lpad(nextval('public.ventas_folio_seq')::text, 6, '0');

  insert into public.ventas (folio, sucursal_id, usuario_id, turno_id, subtotal, descuento, total, vuelto, estado)
  values (v_folio, p_sucursal_id, v_usuario_id, p_turno_id, 0, coalesce(p_descuento, 0), 0, 0, 'completada')
  returning * into v_venta;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_producto_id := (v_item ->> 'producto_id')::uuid;
    v_cantidad_presentacion := (v_item ->> 'cantidad_presentacion')::numeric;

    if v_cantidad_presentacion is null or v_cantidad_presentacion <= 0 then
      raise exception 'La cantidad de cada partida debe ser mayor a cero';
    end if;

    select activo into v_producto_activo from public.productos where id = v_producto_id;
    if v_producto_activo is null or v_producto_activo = false then
      raise exception 'El producto % no existe o está inactivo', v_producto_id;
    end if;

    select id, factor_conversion, precio_venta
    into v_presentacion
    from public.presentaciones
    where id = (v_item ->> 'presentacion_id')::uuid
      and producto_id = v_producto_id
      and activa = true;

    if v_presentacion.id is null then
      raise exception 'La presentación % no existe, está inactiva o no pertenece al producto %', v_item ->> 'presentacion_id', v_producto_id;
    end if;

    v_cantidad_base := v_cantidad_presentacion * v_presentacion.factor_conversion;
    v_subtotal_partida := round(v_cantidad_presentacion * v_presentacion.precio_venta, 2);
    v_subtotal := v_subtotal + v_subtotal_partida;

    insert into public.venta_partidas (
      venta_id, producto_id, presentacion_id, cantidad_presentacion,
      factor_conversion_aplicado, cantidad_unidad_base, precio_unitario, subtotal
    ) values (
      v_venta.id, v_producto_id, v_presentacion.id, v_cantidad_presentacion,
      v_presentacion.factor_conversion, v_cantidad_base, v_presentacion.precio_venta, v_subtotal_partida
    );

    -- Descuento de inventario + kardex, atómico dentro de esta misma transacción.
    perform public.aplicar_movimiento_kardex(
      v_producto_id, p_sucursal_id, 'venta', v_cantidad_base,
      'venta', v_venta.id, v_usuario_id, 'Venta ' || v_folio
    );
  end loop;

  v_total := v_subtotal - coalesce(p_descuento, 0);
  if v_total < 0 then
    raise exception 'El descuento (%) no puede ser mayor al subtotal (%)', p_descuento, v_subtotal;
  end if;

  for v_pago in select * from jsonb_array_elements(p_pagos)
  loop
    if (v_pago ->> 'monto')::numeric <= 0 then
      raise exception 'El monto de cada pago debe ser mayor a cero';
    end if;
    insert into public.pagos (venta_id, metodo_pago, monto, referencia)
    values (
      v_venta.id,
      (v_pago ->> 'metodo_pago')::public.metodo_pago,
      (v_pago ->> 'monto')::numeric,
      v_pago ->> 'referencia'
    );
    v_suma_pagos := v_suma_pagos + (v_pago ->> 'monto')::numeric;
  end loop;

  if v_suma_pagos < v_total then
    raise exception 'Los pagos (%) no cubren el total de la venta (%)', v_suma_pagos, v_total;
  end if;

  update public.ventas
  set subtotal = v_subtotal, total = v_total, vuelto = v_suma_pagos - v_total
  where id = v_venta.id
  returning * into v_venta;

  insert into public.auditoria (tabla, registro_id, accion, usuario_id, sucursal_id, datos_nuevos)
  values ('ventas', v_venta.id, 'venta.creada', v_usuario_id, p_sucursal_id, to_jsonb(v_venta));

  insert into public.eventos_outbox (tipo_evento, sucursal_id, payload)
  values ('venta.creada', p_sucursal_id, to_jsonb(v_venta));

  return v_venta;
end;
$$;

revoke execute on function public.registrar_venta(uuid, uuid, jsonb, jsonb, numeric) from public;
grant execute on function public.registrar_venta(uuid, uuid, jsonb, jsonb, numeric) to authenticated;
