-- Fase 1: extensiones, tipos enumerados y utilidades compartidas.

create extension if not exists pgcrypto;

-- Roles del sistema (ver docs/ARCHITECTURE.md §4)
create type public.rol_usuario as enum (
  'admin_general',
  'gerente_sucursal',
  'cajero',
  'almacen',
  'compras',
  'repartidor'
);

-- Unidad base en la que se controla el inventario de cada producto.
create type public.unidad_medida as enum (
  'litro',
  'kilogramo',
  'pieza',
  'unidad'
);

-- Tipos de movimiento de Kardex. 'venta' y 'traspaso_*' se generan sólo
-- desde funciones del sistema; 'entrada'/'salida'/'ajuste_*' pueden
-- registrarse manualmente por Almacén/Admin con motivo obligatorio.
create type public.tipo_movimiento_kardex as enum (
  'entrada',
  'salida',
  'ajuste_positivo',
  'ajuste_negativo',
  'traspaso_salida',
  'traspaso_entrada',
  'venta',
  'devolucion'
);

create type public.metodo_pago as enum (
  'efectivo',
  'tarjeta',
  'transferencia'
);

create type public.estado_venta as enum (
  'completada',
  'cancelada'
);

create type public.estado_turno as enum (
  'abierto',
  'cerrado'
);

-- Trigger genérico para mantener updated_at.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
