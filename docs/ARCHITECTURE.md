# Arquitectura — Sistema Comercial Multisucursal (Distribuidora de productos de limpieza)

Este documento es la referencia de diseño de la **Fase 1**. Cualquier decisión
técnica menor no descrita aquí se resuelve siguiendo los principios de este
documento (integridad de datos primero, sin arquitectura offline, todo
multisucursal desde el modelo de datos).

## 1. Visión general de la arquitectura

```
┌─────────────────────────────────────────────────────────────────┐
│                     Sucursal 1 / 2 / 3 / 4 / n                  │
│         (Cajero, Gerente, Almacén, Compras, Repartidor)         │
│                     Requiere Internet siempre                    │
└───────────────────────────────┬───────────────────────────────┘
                                  │ HTTPS
                                  ▼
┌─────────────────────────────────────────────────────────────────┐
│                     Next.js 14 (App Router) + TS                 │
│  - Server Components para lectura (SSR, respeta RLS por sesión)  │
│  - Server Actions / Route Handlers para mutaciones                │
│  - Cliente Supabase (browser) sólo para Realtime y formularios    │
└───────────────────────────────┬───────────────────────────────┘
                                  │ supabase-js (PostgREST / RPC / Realtime)
                                  ▼
┌─────────────────────────────────────────────────────────────────┐
│                          SUPABASE (única, central)                │
│  - PostgreSQL (única fuente de verdad, sin réplicas locales)      │
│  - Auth (usuarios, sesiones, JWT con rol y sucursal)               │
│  - RLS en TODAS las tablas de negocio                              │
│  - Funciones RPC SECURITY DEFINER para operaciones transaccionales │
│    (venta, movimientos de inventario, apertura/cierre de caja)     │
│  - Realtime (canal de inventario/ventas para tablero multisucursal)│
│  - Tabla outbox de eventos → consumida después por n8n             │
└───────────────────────────────┬───────────────────────────────┘
                                  │ (fase posterior)
                                  ▼
                         n8n (automatizaciones)
        alertas de stock, sugerencias de compra, WhatsApp, cobranza…
```

Decisiones clave:

- **No hay base de datos local por sucursal.** Todas las sucursales leen y
  escriben contra el mismo proyecto Supabase. No se implementa cola offline,
  sync ni cache persistente de escritura.
- **PostgreSQL es la única fuente de verdad.** El frontend nunca calcula
  inventario "de memoria": siempre lee el estado desde `inventario` y todo
  cambio de esa tabla ocurre exclusivamente a través de funciones `SECURITY
  DEFINER` (ver §8), nunca por `UPDATE` directo desde el cliente.
- **RLS como perímetro de seguridad real**, no sólo el frontend. Un cajero
  autenticado que intente leer ventas de otra sucursal por API directa es
  bloqueado por Postgres, no sólo por la UI.
- **JWT enriquecido**: el rol y la sucursal del usuario viven en la tabla
  `profiles` (no en `auth.users`), y las políticas RLS consultan esa tabla vía
  funciones `STABLE SECURITY DEFINER` (evita recursión de RLS y consultas N+1).

## 2. Estructura de carpetas

```
FINAL-STACION/
├── docs/
│   └── ARCHITECTURE.md              ← este documento
├── supabase/
│   ├── config.toml                  ← config del CLI de Supabase
│   ├── migrations/                  ← única fuente de verdad del esquema (SQL versionado)
│   │   ├── 0001_extensions_and_types.sql
│   │   ├── 0002_sucursales.sql
│   │   ├── 0003_profiles_roles_permisos.sql
│   │   ├── 0004_catalogo.sql
│   │   ├── 0005_inventario_kardex.sql
│   │   ├── 0006_caja_ventas.sql
│   │   ├── 0007_auditoria_outbox.sql
│   │   ├── 0008_rls_policies.sql
│   │   └── 0009_seed_roles_permisos.sql
│   └── seed.sql                     ← datos de arranque (roles/permisos, NO datos falsos de negocio)
└── sistema-comercial/                ← app Next.js
    ├── src/
    │   ├── app/
    │   │   ├── (auth)/
    │   │   │   └── login/page.tsx
    │   │   ├── (dashboard)/
    │   │   │   ├── layout.tsx        ← shell: sidebar + topbar + guard de sesión
    │   │   │   ├── dashboard/page.tsx
    │   │   │   ├── ventas/                     (POS)
    │   │   │   ├── inventario/
    │   │   │   ├── productos/
    │   │   │   ├── categorias/
    │   │   │   ├── usuarios/
    │   │   │   ├── sucursales/
    │   │   │   └── caja/
    │   │   ├── api/                  ← Route Handlers (operaciones con service role)
    │   │   │   └── usuarios/route.ts
    │   │   └── layout.tsx
    │   ├── features/                 ← lógica de negocio por dominio (screaming architecture)
    │   │   ├── ventas/
    │   │   │   ├── actions.ts        ← server actions (invocan RPC registrar_venta)
    │   │   │   ├── components/
    │   │   │   └── types.ts
    │   │   ├── inventario/
    │   │   ├── productos/
    │   │   ├── usuarios/
    │   │   └── sucursales/
    │   ├── components/ui/            ← shadcn/ui (botones, tablas, dialogs, etc.)
    │   ├── lib/
    │   │   ├── supabase/
    │   │   │   ├── client.ts         ← createBrowserClient
    │   │   │   ├── server.ts         ← createServerClient (cookies, SSR)
    │   │   │   ├── admin.ts          ← service role, SOLO en server/route handlers
    │   │   │   └── middleware.ts
    │   │   ├── permisos.ts           ← matriz de permisos por rol (espejo de rol_permisos)
    │   │   └── utils.ts
    │   ├── types/
    │   │   └── database.types.ts     ← generado con `supabase gen types typescript`
    │   └── middleware.ts             ← protección de rutas + refresh de sesión
    ├── .env.example
    ├── package.json
    └── tsconfig.json
```

**Por qué esta estructura:** separa el *esquema* (versionado en `supabase/migrations`,
independiente del framework de frontend) del *frontend* (Next.js). Esto
permite que, en el futuro, otro cliente (app móvil del repartidor, por
ejemplo) consuma el mismo backend sin duplicar reglas de negocio: las reglas
de integridad viven en Postgres (constraints, triggers, funciones), no sólo
en TypeScript.

## 3. Esquema PostgreSQL (Fase 1)

### 3.1 Tipos y catálogos

```
rol_usuario            ENUM: admin_general, gerente_sucursal, cajero, almacen, compras, repartidor
unidad_medida           ENUM: litro, kilogramo, pieza, unidad
tipo_movimiento_kardex  ENUM: entrada, salida, ajuste_positivo, ajuste_negativo,
                               traspaso_salida, traspaso_entrada, venta, devolucion
metodo_pago             ENUM: efectivo, tarjeta, transferencia
estado_venta            ENUM: completada, cancelada
estado_turno            ENUM: abierto, cerrado
```

### 3.2 Tablas principales y relaciones

```
sucursales
  id, codigo (unique), nombre, direccion, telefono, activa, created_at

profiles  (1:1 con auth.users)
  id (PK = auth.users.id), nombre_completo, telefono,
  rol (rol_usuario), sucursal_id → sucursales.id  NULL si rol = admin_general,
  activo, created_at, updated_at

permisos
  codigo (PK), modulo, descripcion

rol_permisos
  rol (rol_usuario), permiso_codigo → permisos.codigo   PK(rol, permiso_codigo)

categorias
  id, nombre, descripcion, activa, created_at

productos
  id, sku (unique), nombre, descripcion, categoria_id → categorias.id,
  unidad_base (unidad_medida), activo, created_at, updated_at

presentaciones
  id, producto_id → productos.id, nombre, factor_conversion (>0, en unidad_base),
  precio_venta, codigo_barras, activa, created_at
  -- Ej: producto "Cloro" (unidad_base=litro) → presentaciones
  --     "1 L" factor=1, "5 L" factor=5, "10 L" factor=10, "20 L" factor=20

inventario                                    -- SIN escritura directa de clientes
  producto_id → productos.id,
  sucursal_id → sucursales.id,
  cantidad NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  updated_at
  PK(producto_id, sucursal_id)

kardex_movimientos                            -- append-only, SIN escritura directa
  id, producto_id, sucursal_id, tipo_movimiento, cantidad (>0, en unidad_base),
  saldo_anterior, saldo_nuevo, referencia_tipo, referencia_id, usuario_id,
  motivo, created_at

caja_turnos
  id, sucursal_id, usuario_id (cajero), fecha_apertura, monto_apertura,
  fecha_cierre, monto_cierre, estado (estado_turno)
  -- índice único parcial: un usuario sólo puede tener un turno "abierto" a la vez

ventas                                        -- SIN INSERT directo de clientes
  id, folio (unique), sucursal_id, usuario_id (cajero), turno_id,
  subtotal, descuento, total, vuelto, estado (estado_venta), created_at

venta_partidas
  id, venta_id → ventas.id, producto_id, presentacion_id,
  cantidad_presentacion (>0), factor_conversion_aplicado,
  cantidad_unidad_base (=cantidad_presentacion * factor_conversion_aplicado),
  precio_unitario, subtotal

pagos
  id, venta_id → ventas.id, metodo_pago, monto (>0), referencia, created_at

auditoria                                     -- log genérico, poblado por triggers
  id, tabla, registro_id, accion, usuario_id, sucursal_id,
  datos_anteriores JSONB, datos_nuevos JSONB, created_at

eventos_outbox                                -- preparación para n8n (§9)
  id, tipo_evento, sucursal_id, payload JSONB, procesado, created_at
```

### 3.3 Relaciones (resumen)

- `profiles.sucursal_id → sucursales.id` (N:1, nullable sólo para admin general)
- `presentaciones.producto_id → productos.id` (N:1)
- `productos.categoria_id → categorias.id` (N:1)
- `inventario` es la tabla puente N:M **con atributo** entre `productos` y
  `sucursales` (una fila por combinación producto+sucursal → mismo patrón que
  el ejemplo del Cloro en 4 sucursales).
- `kardex_movimientos` referencia `producto_id + sucursal_id` y opcionalmente
  un documento origen (`referencia_tipo/referencia_id`: venta, ajuste, traspaso…).
- `ventas 1:N venta_partidas`, `ventas 1:N pagos`, `ventas N:1 caja_turnos`.
- `venta_partidas.presentacion_id → presentaciones.id` (nunca se vende directo
  en unidad base salvo que exista una presentación "1 unidad base" = factor 1).

## 4. Roles y permisos

| Rol | Alcance de datos | Puede |
|---|---|---|
| **Administrador General** | Toda la empresa (todas las sucursales) | Todo: usuarios, sucursales, catálogo, ver inventario/ventas consolidado, reportes globales |
| **Gerente de Sucursal** | Sólo su sucursal (`sucursal_id`) | Ver ventas/inventario/kardex/caja de su sucursal, ver staff de su sucursal |
| **Cajero** | Sólo su sucursal, sólo sus propias ventas/turno | Abrir/cerrar su turno, registrar ventas, ver sus propias ventas |
| **Almacén** | Sólo su sucursal | Ver inventario/kardex de su sucursal, registrar movimientos manuales (entradas/ajustes) con motivo obligatorio |
| **Compras** | Toda la empresa (para abastecimiento) | Fase 1: sólo lectura de catálogo e inventario consolidado (el módulo de Compras/Proveedores se construye en fase posterior) |
| **Repartidor** | Sólo lo asignado a él | Fase 1: sin módulo propio aún (Repartos es fase posterior); no tiene acceso a ventas/inventario |

La matriz fina de permisos vive en la tabla `rol_permisos` (código de permiso
→ rol), sembrada en `0009_seed_roles_permisos.sql`, y se refleja en
`src/lib/permisos.ts` para gatear la UI. **La autoridad real es siempre RLS +
las funciones RPC**, nunca el frontend: ocultar un botón es UX, no seguridad.

## 5. Políticas RLS (estrategia)

Reglas generales aplicadas a **todas** las tablas de negocio:

1. RLS habilitado (`ENABLE ROW LEVEL SECURITY`) y **sin policy = sin acceso**
   (fail closed).
2. Funciones helper `STABLE SECURITY DEFINER` en `public` para evitar
   recursión y repetición:
   - `public.current_rol()` → rol del usuario autenticado
   - `public.current_sucursal()` → sucursal del usuario autenticado
   - `public.es_admin_general()` → boolean
   - `public.tiene_acceso_sucursal(target uuid)` → admin_general = true,
     resto = `target = current_sucursal()`
3. Tablas de **catálogo** (`sucursales`, `categorias`, `productos`,
   `presentaciones`, `permisos`, `rol_permisos`): `SELECT` abierto a cualquier
   usuario autenticado (se necesita en toda sucursal para vender); `INSERT /
   UPDATE / DELETE` sólo `admin_general` (y `compras` para catálogo de
   producto en fases futuras).
4. Tablas **operativas por sucursal** (`inventario`, `kardex_movimientos`,
   `ventas`, `venta_partidas`, `pagos`, `caja_turnos`): `SELECT` filtrado por
   `tiene_acceso_sucursal(sucursal_id)`, y además por rol (p. ej. cajero sólo
   `usuario_id = auth.uid()`). **`INSERT/UPDATE/DELETE` no se otorgan a
   `authenticated`** en estas tablas: el único camino de escritura es a través
   de funciones `SECURITY DEFINER` (RPC), que validan reglas de negocio antes
   de tocar la tabla. Esto es lo que impide "editar un número" de inventario.
5. `profiles`: cada usuario ve su propia fila; `admin_general` ve todas;
   `gerente_sucursal` ve las de su sucursal (solo lectura). Sólo
   `admin_general` puede crear/editar/desactivar usuarios.
6. `auditoria` y `eventos_outbox`: `SELECT` sólo `admin_general` (o el rol de
   servicio que use n8n más adelante); no hay `INSERT` de clientes, sólo de
   triggers.

## 6. Integridad del inventario

Tres capas, redundantes a propósito:

1. **Privilegios de Postgres**: se revoca `INSERT/UPDATE/DELETE` sobre
   `inventario` y `kardex_movimientos` al rol `authenticated`. Sólo las
   funciones `SECURITY DEFINER` (dueño = rol con privilegios, no el usuario
   final) pueden escribir ahí.
2. **Función única de aplicación de movimientos** —
   `public.aplicar_movimiento_kardex(...)`: en una misma transacción
   (a) hace `SELECT ... FOR UPDATE` de la fila de `inventario` (evita
   condiciones de carrera entre cajeros de la misma sucursal vendiendo el
   mismo producto simultáneamente), (b) valida que el saldo resultante no sea
   negativo cuando el movimiento es de salida, (c) actualiza `inventario`,
   (d) inserta la fila en `kardex_movimientos` con `saldo_anterior` y
   `saldo_nuevo`. **Nunca existe un `UPDATE` a `inventario` sin su
   correspondiente fila de kardex**, porque ocurren en la misma función.
3. **Toda entrada pasa por esta función**: venta (`registrar_venta`),
   movimiento manual de almacén (`registrar_movimiento_manual`), y en fases
   futuras compras/traspasos/devoluciones. No hay una segunda puerta.

Conversión a unidad base: `venta_partidas.cantidad_unidad_base` se calcula
**en el servidor** (`cantidad_presentacion * presentaciones.factor_conversion`),
nunca confiando en un valor enviado por el cliente. Ejemplo: 2 garrafas de 20
L ⇒ `2 * 20 = 40` litros descontados de `inventario` de esa sucursal.

## 7. Flujo de venta (POS)

```
Cajero abre turno (si no tiene uno abierto)
        │
        ▼
Cajero arma carrito: producto + presentación + cantidad
        │  (precio y factor_conversion se leen del catálogo, no se capturan a mano)
        ▼
Cajero cobra (uno o varios pagos: efectivo/tarjeta/transferencia)
        │
        ▼
Cliente invoca RPC  registrar_venta(sucursal_id, turno_id, items[], pagos[])
        │
        ▼
┌───────────────────────── transacción atómica en Postgres ─────────────────────────┐
│ 1. Verifica turno abierto y pertenece al cajero/sucursal                          │
│ 2. Por cada partida: bloquea inventario (FOR UPDATE), valida stock suficiente     │
│ 3. Inserta VENTA (folio, totales)                                                 │
│ 4. Inserta PARTIDAS (con conversión a unidad base ya calculada)                   │
│ 5. Inserta PAGOS y valida que la suma cubra el total                              │
│ 6. Por cada partida: aplicar_movimiento_kardex(tipo='venta') → INVENTARIO + KARDEX │
│ 7. Inserta AUDITORÍA ("venta.creada", datos_nuevos = venta completa)              │
│ 8. Inserta EVENTOS_OUTBOX ("venta.creada") para consumo futuro de n8n             │
│                                                                                     │
│ Si cualquier paso falla (stock insuficiente, pago incompleto, turno cerrado…):    │
│  → RAISE EXCEPTION → ROLLBACK automático de TODO lo anterior.                     │
│    No puede quedar una venta a medias, ni una partida sin su pago, ni un          │
│    descuento de inventario sin su kardex.                                         │
└─────────────────────────────────────────────────────────────────────────────────┘
        │
        ▼
Devuelve folio + comprobante → UI imprime/muestra ticket
```

## 8. Autenticación y control de acceso

- **Supabase Auth** (email + password para Fase 1; se puede añadir magic
  link/SSO después sin tocar el esquema).
- Los usuarios **no se autoregistran**: el Administrador General los crea
  desde el módulo de Usuarios (usa la Service Role key en un Route Handler
  del servidor, nunca expuesta al cliente) y asigna rol + sucursal en el
  mismo paso transaccional (si falla la creación del `profile`, se revierte
  el alta en `auth.users`).
- `middleware.ts` de Next.js valida sesión en cada request a `(dashboard)/*`
  y redirige a `/login` si no hay sesión; el layout del dashboard vuelve a
  verificar rol/sucursal server-side antes de renderizar módulos restringidos
  (defensa en profundidad, no confiar sólo en RLS para la UX).
- El JWT de Supabase no necesita custom claims en Fase 1: cada request server
  side resuelve `profiles` por `auth.uid()` (una sola consulta, cacheada por
  request).

## 9. Preparación para n8n (sin construir workflows todavía)

- Tabla `eventos_outbox` recibe un registro (vía trigger) cada vez que ocurre
  un hecho relevante: `venta.creada`, `inventario.movimiento`,
  `inventario.stock_bajo` (cuando `cantidad` cruza un umbral configurable
  futuro), `producto.creado/actualizado`, `sucursal.creada`. n8n podrá:
  - Consultar por polling (`SELECT ... WHERE procesado = false`) usando la
    Service Role key, o
  - Suscribirse a **Supabase Realtime** sobre `eventos_outbox` para push
    inmediato.
- Las tablas de `proveedores`, `compras` y `clientes` se diseñarán en la fase
  en que se construyan esos módulos; el patrón de outbox ya definido se
  reutiliza igual para esos eventos.
- No se crea ningún workflow de n8n en esta fase; sólo se deja el punto de
  enganche (tabla + eventos) para que la integración futura no requiera
  cambios de esquema.

## 10. Plan de implementación por fases

| Fase | Contenido |
|---|---|
| **Fase 1 (ahora)** | Arquitectura, Supabase, esquema completo, auth, sucursales, usuarios, roles, permisos, productos, categorías, presentaciones, inventario por sucursal, kardex, POS básico |
| **Fase 2** | Proveedores, Compras/abastecimiento, Traspasos entre sucursales, Clientes, cuentas por cobrar |
| **Fase 3** | Caja avanzada (arqueos, cortes X/Z), Reportes (ventas, inventario valorizado, rotación), Dashboard ejecutivo consolidado con Realtime |
| **Fase 4** | Repartos (asignación de rutas, estatus de entrega, vista del Repartidor) |
| **Fase 5** | Módulo "¿Qué comprar?" (sugerencias de reabastecimiento) |
| **Fase 6** | Automatizaciones n8n: alertas de inventario, sugerencias de compra, reportes automáticos, WhatsApp, cobranza, avisos, seguimiento |

Cada fase se entrega funcional de extremo a extremo (schema + RLS + UI real
conectada a Supabase), sin pantallas ni botones que simulen funcionalidad
inexistente.
