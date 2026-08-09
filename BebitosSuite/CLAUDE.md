# CLAUDE.md — BebitosSuite

Reglas permanentes para trabajar en este proyecto. No romper estas reglas al
agregar o modificar funcionalidad.

- **BEBITOS tiene 2 usuarios**: DUEÑO y TRABAJADORA. No agregar roles,
  gerentes, sucursales ni estructuras empresariales que no correspondan a un
  negocio de 2 personas.
- **Menos clics, menos errores, más velocidad.** Antes de agregar cualquier
  función, preguntar si resuelve una necesidad real de BEBITOS. Si no, no se
  agrega.
- **Offline-first siempre.** El sistema debe operar sin internet, sin
  servidor, sin API, sin CDN. Ninguna dependencia externa obligatoria.
- **IndexedDB es la fuente de verdad** (`assets/js/db.js`). LocalStorage
  solo para sesión y preferencias visuales ligeras.
- **Integridad de inventario**: nunca modificar `inventario` sin pasar por
  `App.Inventory.aplicarMovimiento(...)`, y nunca sin su fila de movimiento
  correspondiente (mismo patrón que el kardex del sistema-comercial).
- **No crear botones falsos ni módulos a medias.** Todo lo que se muestra en
  la UI debe estar conectado a una función real que persiste en IndexedDB.
- **No eliminar funcionalidad válida existente** al agregar una nueva fase.
- **Revisar `./assets/`** antes de tocar el catálogo visual — usar imágenes
  reales si existen, nunca sustituir una imagen válida por un placeholder.
- **Licencia obligatoria** antes del login (`assets/js/license.js`).
  Verificación (clave pública) vive en `index.html`. La firma/generación
  (clave privada) vive únicamente en `license-generator.html`, que NUNCA se
  entrega al cliente.
- **Diseño táctil**: botones mínimo 44px, botones principales 50-64px, sin
  scroll horizontal accidental.
- **Probar antes de declarar terminado.** Seguir el flujo completo:
  Login → Producto → Variante → Inventario → Venta/Apartado → Cobro/Abono →
  Caja → Documento → Reporte → Respaldo.

## Estructura

```
BebitosSuite/
├── index.html                 (shell + pantallas, un solo punto de entrada)
├── license-generator.html     (PRIVADO — nunca distribuir)
├── assets/
│   ├── css/styles.css
│   ├── js/                    (namespaces App.* cargados como <script> clásicos)
│   │   ├── db.js              App.Database
│   │   ├── util.js            helpers (folios, formato, imagenes, toast)
│   │   ├── audit.js           App.Audit
│   │   ├── auth.js            App.Auth
│   │   ├── license.js         App.LicenseManager
│   │   ├── settings.js        App.Settings
│   │   ├── catalog.js         App.Categories, App.Sizes, App.Products, App.Variants
│   │   ├── inventory.js       App.Inventory
│   │   ├── pos.js             App.POS, App.Sales
│   │   ├── customers.js       App.Customers
│   │   ├── layaways.js        App.Layaways, App.LayawayPayments
│   │   ├── purchasing.js      App.Purchasing, App.Suppliers
│   │   ├── cashregister.js    App.CashRegister
│   │   ├── reports.js         App.Reports
│   │   ├── documents.js       App.Documents (impresión, CSV)
│   │   ├── backup.js          App.Backup
│   │   ├── ui.js               App.UI (router SPA + pantallas)
│   │   └── main.js            arranque
│   └── (logo / fotos reales del negocio)
```

## Notas técnicas

- IndexedDB vía `file://` puede tener restricciones en algunos navegadores
  (especialmente Chrome). Para uso diario se recomienda servir la carpeta
  con un servidor estático simple (`npx serve BebitosSuite` o
  `python3 -m http.server`) mientras no exista la versión Electron.
- Nada de build step: HTML5 + CSS3 + JS moderno, cargado directamente por
  el navegador.
