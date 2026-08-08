-- Fase 1 (hardening): cierra hallazgos del linter de seguridad de Supabase.
--
-- Supabase otorga EXECUTE sobre funciones nuevas del esquema public
-- directamente a los roles anon/authenticated/service_role (vía ALTER
-- DEFAULT PRIVILEGES), no sólo a PUBLIC. El "revoke ... from public" de
-- las migraciones anteriores no bastaba: había que revocar explícitamente
-- de anon (y de authenticated en las funciones puramente internas).

-- aplicar_movimiento_kardex: SOLO debe invocarse internamente desde otras
-- funciones SECURITY DEFINER (registrar_venta, registrar_movimiento_manual).
revoke execute on function public.aplicar_movimiento_kardex(
  uuid, uuid, public.tipo_movimiento_kardex, numeric, text, uuid, uuid, text
) from anon, authenticated;

-- Funciones transaccionales: uso exclusivo de usuarios autenticados.
revoke execute on function public.registrar_movimiento_manual(
  uuid, uuid, public.tipo_movimiento_kardex, numeric, text
) from anon;

revoke execute on function public.abrir_turno(uuid, numeric) from anon;
revoke execute on function public.cerrar_turno(uuid, numeric) from anon;
revoke execute on function public.registrar_venta(uuid, uuid, jsonb, jsonb, numeric) from anon;

-- Funciones de trigger: nunca deben invocarse directamente vía RPC, sólo
-- las dispara Postgres al hacer INSERT/UPDATE/DELETE en la tabla asociada.
revoke execute on function public.fn_auditoria() from anon, authenticated;
revoke execute on function public.fn_outbox_evento() from anon, authenticated;

-- search_path explícito (antes faltaba en esta función).
alter function public.set_updated_at() set search_path = public;
