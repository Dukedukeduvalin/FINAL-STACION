# BEBITOS SUITE

Sistema de punto de venta, inventario, apartados y caja para **BEBITOS**
(ropa, calzado y accesorios infantiles para ceremonias). Aplicación web
**offline-first**: funciona sin internet, sin servidor y sin dependencias
externas. Todos los datos viven en el navegador (IndexedDB).

## Cómo usarlo

1. Copia la carpeta `BebitosSuite/` al equipo donde se usará (PC, tablet o
   celular con navegador Chrome/Edge/Firefox actualizado).
2. **No lo abras con doble clic sobre `index.html`.** Por restricciones de
   algunos navegadores con IndexedDB en `file://`, sirve la carpeta con un
   servidor local simple:
   - `npx serve BebitosSuite` (requiere Node), o
   - `python3 -m http.server 8080` parado dentro de `BebitosSuite/`
   y abre la dirección que te indique (ej. `http://localhost:8080`).
3. La primera vez pedirá **activar la licencia**: copia el "Device ID" que
   aparece en pantalla y mándalo al proveedor del software para que te
   genere la clave de licencia (ver `license-generator.html`, que NO se
   entrega al negocio).
4. Inicia sesión con alguno de los dos usuarios de fábrica y cambia el PIN
   cuando el sistema lo pida:
   - **Dueño/a** — PIN inicial `1234`
   - **Trabajadora** — PIN inicial `1111`

## Uso diario

- **Nueva Venta**: buscar/tocar producto → elegir color y talla → agregar →
  cobrar.
- **Apartados**: requieren cliente. Al crearlos se reserva la mercancía
  (no se descuenta hasta la entrega). Acepta abonos parciales; al llegar el
  saldo a cero se marca *Liquidado* y ya se puede *Entregar*.
- **Caja**: ábrela al iniciar el día con el monto inicial; ciérrala al
  terminar para generar el corte (efectivo esperado vs contado).
- **Respaldo**: en Configuración → Respaldo, exporta un JSON periódicamente
  (por ejemplo a un USB o a la nube personal) y guárdalo en un lugar seguro.
  Restaurar un respaldo reemplaza toda la información actual.

## Notas técnicas

- HTML5 + CSS3 + JavaScript moderno. Sin frameworks, sin build step, sin
  CDN obligatorio.
- `assets/js/db.js` centraliza el esquema de IndexedDB; `assets/js/*.js`
  contiene la lógica de negocio (uno por dominio); `assets/js/ui-*.js`
  contiene las pantallas.
- Ver `CLAUDE.md` para las reglas permanentes del proyecto antes de
  modificar código.
- Pensado para evolucionar a una app de escritorio (`BEBITOS SUITE.exe`)
  con Electron en una fase posterior, sin rediseñar el modelo de datos.
