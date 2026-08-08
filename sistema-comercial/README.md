# Sistema Comercial — Distribuidora (Fase 1)

Sistema comercial multisucursal para una distribuidora de productos de
limpieza. Next.js + TypeScript en el frontend, Supabase (PostgreSQL, Auth,
RLS, Realtime) como backend central único. No hay arquitectura offline: toda
sucursal opera contra la misma base de datos, siempre con Internet.

Ver el diseño completo en [`../docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md)
y la preparación para automatizaciones futuras en
[`../docs/N8N.md`](../docs/N8N.md).

## Requisitos

- Node.js 20.9+ (Next.js 16 lo exige como mínimo)
- Una cuenta/proyecto de [Supabase](https://supabase.com)
- Opcional: [Supabase CLI](https://supabase.com/docs/guides/cli) para
  aplicar las migraciones desde tu máquina

## 1. Crear el proyecto de Supabase

1. Crea un proyecto nuevo en https://supabase.com/dashboard.
2. En **Project Settings → API**, copia:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (¡nunca la expongas al
     cliente ni la subas a git!)

## 2. Aplicar el esquema (`supabase/migrations`)

Las migraciones viven en `supabase/migrations/0001...0009` (raíz del repo,
no dentro de `sistema-comercial/`) y son la única fuente de verdad del
esquema. Dos formas de aplicarlas:

**Opción A — Supabase CLI (recomendado):**

```bash
cd ../                      # raíz del repo, donde está supabase/
supabase link --project-ref <tu-project-ref>
supabase db push             # aplica las migraciones en orden
```

**Opción B — SQL Editor del dashboard:** pega y ejecuta, en orden, el
contenido de cada archivo `supabase/migrations/000N_*.sql` (0001 → 0009).

Esto crea: tipos/enums, sucursales, `profiles` (usuarios), permisos/roles,
catálogo (categorías/productos/presentaciones), inventario + kardex con sus
funciones de integridad, caja/ventas transaccionales, auditoría + outbox
para n8n, y todas las políticas RLS.

## 3. Variables de entorno del frontend

```bash
cp .env.example .env.local
```

Rellena `.env.local` con los 3 valores obtenidos en el paso 1.

## 4. Dar de alta al primer Administrador General

Como todavía no hay usuarios, el alta del primer `admin_general` debe
hacerse una vez por fuera de la UI (después, ese admin crea a todos los
demás desde el módulo **Usuarios**):

1. Dashboard de Supabase → **Authentication → Users → Add user** (con email
   y contraseña reales).
2. Copia el `UUID` del usuario creado.
3. En el **SQL Editor**, ejecuta (reemplazando el UUID y el nombre):

   ```sql
   insert into public.profiles (id, nombre_completo, rol, sucursal_id)
   values ('<uuid-del-usuario>', 'Nombre Apellido', 'admin_general', null);
   ```

## 5. Levantar el frontend

```bash
npm install
npm run dev
```

Abre http://localhost:3000 e inicia sesión con la cuenta creada en el paso 4.

## 6. Dar de alta las sucursales y el catálogo reales

Desde la app (con la cuenta de Administrador General):

1. **Sucursales** → crea las sucursales reales de la empresa.
2. **Inventario → Categorías** → crea las categorías reales.
3. **Inventario → Productos** → crea los productos reales, su unidad base
   (litro/kilogramo/pieza/unidad) y sus presentaciones (con el factor de
   conversión correcto, ej. "Garrafa 20 L" → factor 20).
4. **Inventario → Existencias → Registrar movimiento** → carga el inventario
   inicial real de cada sucursal (tipo `entrada`, con motivo "Carga inicial").
5. **Usuarios** → da de alta al resto del personal (Gerentes, Cajeros,
   Almacén, Compras, Repartidores) con su sucursal correspondiente.

A partir de ahí, **Ventas** ya opera de extremo a extremo contra datos
reales: abrir turno → vender → el inventario y el kardex se actualizan
automáticamente y de forma atómica.

## Scripts

```bash
npm run dev     # entorno de desarrollo (Turbopack)
npm run build   # build de producción
npm run start   # servir el build de producción
npm run lint    # ESLint
```

## Estructura

Ver `docs/ARCHITECTURE.md` §2 para el detalle completo de carpetas. Resumen:

- `supabase/migrations/` — esquema SQL versionado (fuente de verdad)
- `src/app/(auth)` — login
- `src/app/(dashboard)` — shell autenticado + todos los módulos (Ventas,
  Inventario, Usuarios, Sucursales, …)
- `src/lib/supabase/` — clientes Supabase (browser, server, admin) y el
  refresco de sesión usado por `src/proxy.ts`
- `src/components/ui/` — componentes base (estilo shadcn/ui, construidos a
  mano sobre Radix UI porque este entorno no tiene salida a `ui.shadcn.com`)

## Notas de seguridad

- Todas las tablas de negocio tienen RLS habilitado; sin política = sin
  acceso.
- `inventario`, `kardex_movimientos`, `caja_turnos`, `ventas`,
  `venta_partidas`, `pagos`, `auditoria` y `eventos_outbox` **no aceptan**
  `INSERT/UPDATE/DELETE` desde el cliente: toda escritura pasa por las
  funciones `SECURITY DEFINER` (`registrar_venta`, `abrir_turno`,
  `cerrar_turno`, `registrar_movimiento_manual`, `aplicar_movimiento_kardex`).
- La gestión de usuarios (`profiles` + `auth.users`) sólo ocurre en el
  servidor, con la Service Role key, después de verificar explícitamente que
  quien invoca es `admin_general`.
