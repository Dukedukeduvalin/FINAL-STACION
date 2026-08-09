/* ==========================================================================
   App.Backup — exportar/restaurar respaldo completo en JSON (Fase 12).
   Nunca borra la base existente si el archivo importado es inválido.
   ========================================================================== */
(function (global) {
  "use strict";
  const DB = () => global.App.Database;
  const U = () => global.App.Util;
  const Audit = () => global.App.Audit;

  const VERSION = 1;
  const STORES_RESPALDABLES = [
    "usuarios", "categorias", "tallas", "proveedores", "productos", "variantes",
    "inventario", "movimientos", "clientes", "ventas", "apartados", "abonos",
    "compras", "caja_turnos", "caja_movimientos", "auditoria", "configuracion",
    "licencia", "contadores", "fotos",
  ];

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      if (!blob) return resolve(null);
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  async function base64ToBlob(dataUrl) {
    if (!dataUrl) return null;
    const res = await fetch(dataUrl);
    return res.blob();
  }

  async function exportar() {
    const data = {};
    for (const store of STORES_RESPALDABLES) {
      const rows = await DB().getAll(store);
      if (store === "fotos") {
        data[store] = await Promise.all(rows.map(async (f) => ({
          id: f.id, createdAt: f.createdAt,
          full: await blobToBase64(f.full), thumb: await blobToBase64(f.thumb),
        })));
      } else {
        data[store] = rows;
      }
    }
    const payload = { app: "bebitos_suite", version: VERSION, exportedAt: U().nowISO(), data };
    await Audit().registrar("respaldo.exportado", "backup", null, {});
    return payload;
  }

  function validarEstructura(json) {
    if (!json || typeof json !== "object") return { ok: false, error: "El archivo no es un JSON válido." };
    if (json.app !== "bebitos_suite") return { ok: false, error: "Este archivo no es un respaldo de BebitosSuite." };
    if (!json.data || typeof json.data !== "object") return { ok: false, error: "El respaldo no contiene datos." };
    for (const store of STORES_RESPALDABLES) {
      if (json.data[store] !== undefined && !Array.isArray(json.data[store])) {
        return { ok: false, error: `La sección "${store}" del respaldo está dañada.` };
      }
    }
    return { ok: true };
  }

  /** Reemplaza TODO el contenido actual por el del respaldo. Se debe pedir
   * confirmación fuerte antes de llamar esto (ver Util.confirmDialog). */
  async function restaurar(json) {
    const validacion = validarEstructura(json);
    if (!validacion.ok) throw new Error(validacion.error);

    const db = await DB().open();
    for (const store of STORES_RESPALDABLES) {
      const rows = json.data[store];
      if (!rows) continue;
      await new Promise((resolve, reject) => {
        const t = db.transaction(store, "readwrite");
        t.objectStore(store).clear();
        t.oncomplete = resolve;
        t.onerror = () => reject(t.error);
      });
    }
    for (const store of STORES_RESPALDABLES) {
      const rows = json.data[store];
      if (!rows || rows.length === 0) continue;
      if (store === "fotos") {
        for (const f of rows) {
          await DB().put("fotos", { id: f.id, createdAt: f.createdAt, full: await base64ToBlob(f.full), thumb: await base64ToBlob(f.thumb) });
        }
      } else {
        for (const row of rows) await DB().put(store, row);
      }
    }
    await Audit().registrar("respaldo.restaurado", "backup", null, { exportedAt: json.exportedAt });
    return true;
  }

  function descargar(json) {
    const nombre = `bebitos-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    U().downloadFile(nombre, JSON.stringify(json), "application/json");
  }

  global.App = global.App || {};
  global.App.Backup = { exportar, validarEstructura, restaurar, descargar, STORES_RESPALDABLES };
})(window);
