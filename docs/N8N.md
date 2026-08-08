# Preparación para n8n (Fase 1 — sin workflows todavía)

Esta fase **no crea ningún workflow de n8n**. Sólo deja lista la arquitectura
para que, en una fase posterior, n8n pueda:

- consultar el estado del sistema (ventas, inventario, productos, proveedores,
  compras, clientes, sucursales), y
- recibir eventos de negocio para disparar automatizaciones (alertas de
  inventario, sugerencias de compra, reportes automáticos, WhatsApp, cobranza,
  avisos, seguimiento).

## 1. Consultas directas (estado actual)

n8n se conectará con la **Service Role key** (bypassa RLS) y podrá usar tanto
los nodos nativos de Supabase/Postgres como llamadas REST/RPC normales:

- Lectura de catálogo, inventario, ventas, etc. vía PostgREST
  (`GET /rest/v1/<tabla>?...`) o el nodo de Postgres apuntando directo a la
  base.
- Nunca debe usarse la Service Role key desde el frontend; sólo vive en el
  entorno de n8n (variable de entorno / credencial de n8n) y en
  `SUPABASE_SERVICE_ROLE_KEY` del backend Next.js.

## 2. Tabla `eventos_outbox` (patrón Outbox)

```
eventos_outbox
  id, tipo_evento, sucursal_id, payload (jsonb), procesado (bool), created_at
```

Cada hecho de negocio relevante inserta una fila aquí **dentro de la misma
transacción** que lo originó (ver funciones `registrar_venta`,
`registrar_movimiento_manual` y los triggers `fn_outbox_evento` en
`supabase/migrations/0004_auditoria_outbox.sql`). Esto garantiza que el
evento y el hecho de negocio nunca queden desincronizados.

Eventos emitidos en Fase 1:

| `tipo_evento`          | Se dispara desde                          |
|-------------------------|--------------------------------------------|
| `venta.creada`           | `registrar_venta()`                        |
| `inventario.movimiento`  | `registrar_movimiento_manual()`            |
| `producto.actualizado`   | trigger `trg_outbox_producto`              |
| `sucursal.creada`        | trigger `trg_outbox_sucursal_creada`       |

En fases futuras, al construirse Compras/Proveedores/Clientes/Traspasos, se
agregarán triggers análogos (`compra.creada`, `proveedor.actualizado`,
`cliente.creado`, `traspaso.creado`, etc.) reutilizando el mismo patrón —no
requiere cambios de arquitectura, sólo nuevas filas en esta tabla.

### Cómo consumirá n8n esta tabla

Dos estrategias, ambas ya soportadas sin cambios adicionales:

1. **Polling** (más simple para empezar): un workflow con Schedule Trigger
   que hace `SELECT * FROM eventos_outbox WHERE procesado = false ORDER BY
   created_at LIMIT 100`, procesa cada evento y luego marca
   `UPDATE eventos_outbox SET procesado = true WHERE id = ANY(...)`.
2. **Push/Realtime**: n8n (o un pequeño Edge Function puente) se suscribe al
   canal de Supabase Realtime sobre `eventos_outbox` para reaccionar de
   inmediato en vez de esperar al siguiente polling.

`eventos_outbox` sólo es legible por `admin_general` desde la aplicación
(RLS) — n8n la lee con la Service Role key, que bypassa RLS por diseño.

## 3. Ejemplos de automatizaciones futuras (Fase 6, no implementadas aún)

- **Alertas de inventario**: workflow que escucha `inventario.movimiento`,
  compara contra un umbral por producto/sucursal y notifica por WhatsApp/email
  cuando el saldo cae por debajo del mínimo.
- **Sugerencias de compra**: job periódico que cruza `inventario`, ventas
  recientes (`kardex_movimientos` tipo `venta`) y proveedores (Fase 2) para
  proponer órdenes de compra — alimentará el futuro módulo "¿Qué comprar?".
- **Reportes automáticos**: job diario que arma un resumen de `ventas` por
  sucursal y lo envía por correo/WhatsApp.
- **Cobranza / seguimiento**: una vez exista el módulo de Clientes (Fase 2)
  con cuentas por cobrar, workflow que dispara recordatorios según
  `cliente.actualizado` / vencimientos.

Ninguno de estos workflows se construye en Fase 1; este documento es la
referencia para cuando se aborden en la Fase 6 del plan
(`docs/ARCHITECTURE.md` §10).
