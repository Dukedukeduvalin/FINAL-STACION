-- Complemento de 0010: fn_auditoria/fn_outbox_evento conservaban el grant
-- implícito a PUBLIC que Postgres otorga por defecto al crear una función
-- (PUBLIC es heredado por anon/authenticated aunque se les revoque el grant
-- directo). Los triggers siguen funcionando: el disparo de un trigger no
-- requiere que el rol que hace el INSERT/UPDATE/DELETE tenga EXECUTE sobre
-- la función del trigger. Verificado con una inserción/eliminación de
-- prueba en sucursales tras aplicar esta migración.

revoke execute on function public.fn_auditoria() from public;
revoke execute on function public.fn_outbox_evento() from public;
