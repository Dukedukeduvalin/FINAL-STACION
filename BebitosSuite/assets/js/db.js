/* ==========================================================================
   App.Database — capa de acceso a IndexedDB.
   Única fuente de verdad de datos de negocio. LocalStorage sólo se usa
   (en otros módulos) para sesión y preferencias visuales ligeras.
   ========================================================================== */
(function (global) {
  "use strict";

  const DB_NAME = "bebitos_suite";
  const DB_VERSION = 1;

  const STORES = {
    usuarios: { keyPath: "id", autoIncrement: true, indexes: [["nombre", "nombre", {}]] },
    categorias: { keyPath: "id", autoIncrement: true, indexes: [["orden", "orden", {}]] },
    tallas: { keyPath: "id", autoIncrement: true, indexes: [["orden", "orden", {}]] },
    proveedores: { keyPath: "id", autoIncrement: true, indexes: [["nombre", "nombre", {}]] },
    productos: {
      keyPath: "id",
      autoIncrement: true,
      indexes: [
        ["sku", "sku", { unique: true }],
        ["categoriaId", "categoriaId", {}],
        ["proveedorId", "proveedorId", {}],
        ["activo", "activo", {}],
      ],
    },
    variantes: {
      keyPath: "id",
      autoIncrement: true,
      indexes: [
        ["productoId", "productoId", {}],
        ["tallaId", "tallaId", {}],
      ],
    },
    inventario: { keyPath: "varianteId", indexes: [] },
    movimientos: {
      keyPath: "id",
      autoIncrement: true,
      indexes: [
        ["varianteId", "varianteId", {}],
        ["createdAt", "createdAt", {}],
        ["referenciaTipo", "referenciaTipo", {}],
      ],
    },
    clientes: { keyPath: "id", autoIncrement: true, indexes: [["nombre", "nombre", {}]] },
    ventas: {
      keyPath: "id",
      autoIncrement: true,
      indexes: [
        ["folio", "folio", { unique: true }],
        ["clienteId", "clienteId", {}],
        ["createdAt", "createdAt", {}],
        ["turnoId", "turnoId", {}],
        ["estado", "estado", {}],
      ],
    },
    apartados: {
      keyPath: "id",
      autoIncrement: true,
      indexes: [
        ["folio", "folio", { unique: true }],
        ["clienteId", "clienteId", {}],
        ["estado", "estado", {}],
        ["fechaLimite", "fechaLimite", {}],
      ],
    },
    abonos: {
      keyPath: "id",
      autoIncrement: true,
      indexes: [
        ["apartadoId", "apartadoId", {}],
        ["folio", "folio", { unique: true }],
      ],
    },
    compras: {
      keyPath: "id",
      autoIncrement: true,
      indexes: [
        ["folio", "folio", { unique: true }],
        ["proveedorId", "proveedorId", {}],
        ["createdAt", "createdAt", {}],
      ],
    },
    caja_turnos: {
      keyPath: "id",
      autoIncrement: true,
      indexes: [
        ["estado", "estado", {}],
        ["usuarioId", "usuarioId", {}],
      ],
    },
    caja_movimientos: {
      keyPath: "id",
      autoIncrement: true,
      indexes: [
        ["turnoId", "turnoId", {}],
        ["fecha", "fecha", {}],
      ],
    },
    auditoria: {
      keyPath: "id",
      autoIncrement: true,
      indexes: [
        ["fecha", "fecha", {}],
        ["entidad", "entidad", {}],
      ],
    },
    fotos: { keyPath: "id", autoIncrement: true, indexes: [] },
    configuracion: { keyPath: "clave", indexes: [] },
    licencia: { keyPath: "id", indexes: [] },
    contadores: { keyPath: "nombre", indexes: [] },
  };

  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (ev) => {
        const db = req.result;
        Object.keys(STORES).forEach((name) => {
          const cfg = STORES[name];
          let store;
          if (!db.objectStoreNames.contains(name)) {
            store = db.createObjectStore(name, {
              keyPath: cfg.keyPath,
              autoIncrement: !!cfg.autoIncrement,
            });
          } else {
            store = req.transaction.objectStore(name);
          }
          (cfg.indexes || []).forEach(([indexName, keyPath, opts]) => {
            if (!store.indexNames.contains(indexName)) {
              store.createIndex(indexName, keyPath, opts || {});
            }
          });
        });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error("IndexedDB bloqueada por otra pestaña abierta."));
    });
    return dbPromise;
  }

  function tx(storeNames, mode) {
    return open().then((db) => db.transaction(storeNames, mode));
  }

  function reqToPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function add(storeName, value) {
    const t = await tx(storeName, "readwrite");
    const result = await reqToPromise(t.objectStore(storeName).add(value));
    return result;
  }

  async function put(storeName, value) {
    const t = await tx(storeName, "readwrite");
    const result = await reqToPromise(t.objectStore(storeName).put(value));
    return result;
  }

  async function get(storeName, key) {
    const t = await tx(storeName, "readonly");
    return reqToPromise(t.objectStore(storeName).get(key));
  }

  async function getByIndex(storeName, indexName, key) {
    const t = await tx(storeName, "readonly");
    return reqToPromise(t.objectStore(storeName).index(indexName).get(key));
  }

  async function getAllByIndex(storeName, indexName, key) {
    const t = await tx(storeName, "readonly");
    return reqToPromise(t.objectStore(storeName).index(indexName).getAll(key));
  }

  async function getAll(storeName) {
    const t = await tx(storeName, "readonly");
    return reqToPromise(t.objectStore(storeName).getAll());
  }

  async function remove(storeName, key) {
    const t = await tx(storeName, "readwrite");
    await reqToPromise(t.objectStore(storeName).delete(key));
  }

  async function clear(storeName) {
    const t = await tx(storeName, "readwrite");
    await reqToPromise(t.objectStore(storeName).clear());
  }

  async function count(storeName) {
    const t = await tx(storeName, "readonly");
    return reqToPromise(t.objectStore(storeName).count());
  }

  /** Genera folios secuenciales atómicos, nunca reutilizados (incluso si el
   * documento se cancela). Ej: siguienteFolio("ventas", "V-", 6) -> "V-000001" */
  async function siguienteFolio(contador, prefijo, digitos) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction("contadores", "readwrite");
      const store = t.objectStore("contadores");
      const getReq = store.get(contador);
      getReq.onsuccess = () => {
        const actual = getReq.result ? getReq.result.valor : 0;
        const siguiente = actual + 1;
        store.put({ nombre: contador, valor: siguiente });
        t.oncomplete = () => resolve(prefijo + String(siguiente).padStart(digitos, "0"));
        t.onerror = () => reject(t.error);
      };
      getReq.onerror = () => reject(getReq.error);
    });
  }

  /** Ejecuta una operación dentro de una transacción manual sobre varios
   * stores, para operaciones que deben ser atómicas (ej. venta completa). */
  async function runTransaction(storeNames, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(storeNames, mode);
      let result;
      Promise.resolve(fn(t))
        .then((r) => { result = r; })
        .catch((err) => {
          try { t.abort(); } catch (e) { /* ya abortada */ }
          reject(err);
        });
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error("Transacción cancelada"));
    });
  }

  global.App = global.App || {};
  global.App.Database = {
    open,
    tx,
    reqToPromise,
    add,
    put,
    get,
    getByIndex,
    getAllByIndex,
    getAll,
    remove,
    clear,
    count,
    siguienteFolio,
    runTransaction,
    STORES,
  };
})(window);
