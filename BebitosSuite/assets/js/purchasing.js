/* ==========================================================================
   App.Suppliers / App.Purchasing — proveedores, compras, reposición (Fase 8).
   ========================================================================== */
(function (global) {
  "use strict";
  const DB = () => global.App.Database;
  const U = () => global.App.Util;
  const Audit = () => global.App.Audit;

  // --------------------------------------------------------------- Proveedores
  const Suppliers = {
    async listar(texto) {
      let all = await DB().getAll("proveedores");
      if (texto) {
        const t = texto.toLowerCase();
        all = all.filter((p) => (p.nombre || "").toLowerCase().includes(t));
      }
      return all.sort((a, b) => (a.nombre || "").localeCompare(b.nombre || ""));
    },
    async obtener(id) { return DB().get("proveedores", id); },
    async crear({ nombre, contacto, telefono, whatsapp, direccion, notas }) {
      const id = await DB().add("proveedores", {
        nombre, contacto: contacto || "", telefono: telefono || "", whatsapp: whatsapp || "",
        direccion: direccion || "", notas: notas || "", createdAt: U().nowISO(),
      });
      await Audit().registrar("proveedor.creado", "proveedores", id, { nombre });
      return id;
    },
    async editar(id, cambios) {
      const p = await DB().get("proveedores", id);
      if (!p) throw new Error("Proveedor no encontrado.");
      Object.assign(p, cambios);
      await DB().put("proveedores", p);
      await Audit().registrar("proveedor.editado", "proveedores", id, cambios);
    },
    async historialCompras(proveedorId) {
      const compras = await DB().getAllByIndex("compras", "proveedorId", proveedorId);
      return compras.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },
  };

  // ------------------------------------------------------------------ Compras
  // Registrar una compra recibe la mercancía en el mismo paso (spec §45: no
  // hay un stock separado que se toque manualmente).
  async function registrarCompra({ proveedorId, items, notas, usuarioId }) {
    if (!items || items.length === 0) throw new Error("Agrega al menos una partida a la compra.");
    const detalles = await Promise.all(items.map(async (it) => {
      const variante = await DB().get("variantes", it.varianteId);
      if (!variante) throw new Error("Una de las variantes ya no existe.");
      const producto = await DB().get("productos", variante.productoId);
      const talla = await DB().get("tallas", variante.tallaId);
      const costoUnitario = Number(it.costoUnitario) || 0;
      return {
        varianteId: it.varianteId, productoNombre: producto.nombre, modelo: producto.modelo || "",
        color: variante.color, tallaNombre: talla ? talla.nombre : "—",
        cantidad: Number(it.cantidad), costoUnitario, subtotal: Number(it.cantidad) * costoUnitario,
      };
    }));
    const total = detalles.reduce((s, d) => s + d.subtotal, 0);
    const folio = await DB().siguienteFolio("compras", "C-", 6);

    const resultado = await DB().runTransaction(["compras", "inventario", "movimientos"], "readwrite", async (t) => {
      const invStore = t.objectStore("inventario");
      const movStore = t.objectStore("movimientos");
      const compraId = await DB().reqToPromise(t.objectStore("compras").add({
        folio, proveedorId: proveedorId || null, items: detalles, total,
        notas: notas || "", usuarioId, createdAt: U().nowISO(),
      }));
      for (const d of detalles) {
        const inv = (await DB().reqToPromise(invStore.get(d.varianteId))) || { varianteId: d.varianteId, existenciaFisica: 0, reservado: 0 };
        const saldoAnterior = inv.existenciaFisica;
        inv.existenciaFisica += d.cantidad;
        inv.updatedAt = U().nowISO();
        await DB().reqToPromise(invStore.put(inv));
        await DB().reqToPromise(movStore.add({
          varianteId: d.varianteId, tipo: "entrada_compra", cantidad: d.cantidad,
          saldoAnterior, saldoNuevo: inv.existenciaFisica,
          referenciaTipo: "compra", referenciaId: compraId, usuarioId, motivo: null, createdAt: U().nowISO(),
        }));
      }
      return { compraId, folio, total };
    });

    await Audit().registrar("compra.registrada", "compras", resultado.compraId, { folio, total });
    return resultado;
  }

  async function listarCompras() {
    const all = await DB().getAll("compras");
    return all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  async function obtenerCompra(id) { return DB().get("compras", id); }

  // --------------------------------------------------------- Reposición / lista
  /** Reglas simples (no IA): disponible <= stockMinimo => sugerir comprar
   * (stockMinimo - disponible), con mínimo de 1 si está agotado sin mínimo. */
  async function sugerenciasReposicion() {
    const vista = await global.App.Inventory.vistaCompleta();
    return vista
      .filter((v) => v.activo && (v.estado === "agotado" || v.estado === "bajo_stock"))
      .map((v) => ({
        ...v,
        cantidadSugerida: Math.max(1, v.stockMinimo - v.disponible),
      }))
      .sort((a, b) => a.disponible - b.disponible);
  }

  async function listaDeCompraPorProveedor() {
    const [sugerencias, proveedores] = await Promise.all([sugerenciasReposicion(), Suppliers.listar()]);
    const proveedoresPorId = new Map(proveedores.map((p) => [p.id, p]));
    const grupos = new Map();
    sugerencias.forEach((s) => {
      const key = s.proveedorId || "sin_proveedor";
      if (!grupos.has(key)) {
        grupos.set(key, {
          proveedorId: s.proveedorId,
          proveedorNombre: s.proveedorId && proveedoresPorId.has(s.proveedorId) ? proveedoresPorId.get(s.proveedorId).nombre : "Sin proveedor asignado",
          items: [],
        });
      }
      grupos.get(key).items.push(s);
    });
    return Array.from(grupos.values());
  }

  global.App = global.App || {};
  global.App.Suppliers = Suppliers;
  global.App.Purchasing = {
    registrarCompra, listarCompras, obtenerCompra,
    sugerenciasReposicion, listaDeCompraPorProveedor,
  };
})(window);
