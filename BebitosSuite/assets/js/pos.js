/* ==========================================================================
   App.POS / App.Sales — nueva venta, cobro, ticket, folios (Fase 5).
   registrarVenta corre en UNA sola transacción IndexedDB (ventas + kardex +
   inventario + caja), igual de estricto que sistema-comercial/Supabase:
   si algo falla, no queda nada a medias.
   ========================================================================== */
(function (global) {
  "use strict";
  const DB = () => global.App.Database;
  const U = () => global.App.Util;
  const Audit = () => global.App.Audit;

  // ---------------------------------------------------------------- Búsqueda
  const POS = {
    /** Productos activos con su(s) variante(s) e inventario, para las
     * tarjetas del catálogo visual del POS. */
    async catalogoVisual(texto) {
      const [productos, variantes, inv, tallas] = await Promise.all([
        global.App.Productos.listar({ soloActivos: true, texto }),
        DB().getAll("variantes"),
        DB().getAll("inventario"),
        DB().getAll("tallas"),
      ]);
      const invPorVariante = new Map(inv.map((i) => [i.varianteId, i]));
      const tallasPorId = new Map(tallas.map((t) => [t.id, t]));
      return productos.map((p) => {
        const vs = variantes.filter((v) => v.productoId === p.id).map((v) => {
          const i = invPorVariante.get(v.id) || { existenciaFisica: 0, reservado: 0 };
          return { ...v, tallaNombre: tallasPorId.get(v.tallaId)?.nombre || "—", disponible: i.existenciaFisica - i.reservado };
        });
        const totalDisponible = vs.reduce((s, v) => s + Math.max(0, v.disponible), 0);
        return { producto: p, variantes: vs, totalDisponible };
      });
    },
  };

  // ------------------------------------------------------------------ Ventas
  function calcularTotales(items, descuentoGlobalImporte, pagos) {
    const subtotal = items.reduce((s, d) => s + d.cantidad * d.precioUnitario, 0);
    const descuento = items.reduce((s, d) => s + (d.descuentoImporte || 0), 0) + (descuentoGlobalImporte || 0);
    const total = Math.max(0, subtotal - descuento);
    const totalPagado = (pagos || []).reduce((s, p) => s + p.monto, 0);
    const cambio = Math.max(0, totalPagado - total);
    return { subtotal, descuento, total, totalPagado, cambio };
  }

  async function registrarVenta({ clienteId, usuarioId, turnoId, items, pagos, descuentoGlobalImporte, notas }) {
    if (!items || items.length === 0) throw new Error("El carrito está vacío.");
    if (!pagos || pagos.length === 0) throw new Error("Agrega al menos un método de pago.");

    const detalles = await Promise.all(items.map(async (it) => {
      const variante = await DB().get("variantes", it.varianteId);
      if (!variante) throw new Error("Una de las variantes ya no existe.");
      const producto = await DB().get("productos", variante.productoId);
      const talla = await DB().get("tallas", variante.tallaId);
      return {
        varianteId: it.varianteId, productoId: producto.id, productoNombre: producto.nombre,
        modelo: producto.modelo || "", sku: producto.sku || "", color: variante.color,
        tallaNombre: talla ? talla.nombre : "—", cantidad: it.cantidad,
        precioUnitario: it.precioUnitario, descuentoImporte: it.descuentoImporte || 0,
        subtotal: it.cantidad * it.precioUnitario - (it.descuentoImporte || 0),
      };
    }));

    const { subtotal, descuento, total, totalPagado, cambio } = calcularTotales(detalles, descuentoGlobalImporte, pagos);
    if (totalPagado + 0.009 < total) throw new Error("El pago no cubre el total de la venta.");

    const folio = await DB().siguienteFolio("ventas", "V-", 6);

    const resultado = await DB().runTransaction(
      ["ventas", "movimientos", "inventario", "caja_movimientos"],
      "readwrite",
      async (t) => {
        const invStore = t.objectStore("inventario");
        const movStore = t.objectStore("movimientos");

        for (const d of detalles) {
          const inv = (await DB().reqToPromise(invStore.get(d.varianteId))) || { varianteId: d.varianteId, existenciaFisica: 0, reservado: 0 };
          const disponible = inv.existenciaFisica - inv.reservado;
          if (disponible < d.cantidad) {
            throw new Error(`Disponible insuficiente: ${d.productoNombre} ${d.color} talla ${d.tallaNombre} (disponible ${disponible}).`);
          }
        }

        const ventaId = await DB().reqToPromise(t.objectStore("ventas").add({
          folio, clienteId: clienteId || null, usuarioId, turnoId: turnoId || null,
          items: detalles, subtotal, descuento, total, pagos, cambio,
          estado: "completada", notas: notas || "", createdAt: U().nowISO(),
        }));

        for (const d of detalles) {
          const inv = await DB().reqToPromise(invStore.get(d.varianteId));
          const saldoAnterior = inv.existenciaFisica;
          inv.existenciaFisica -= d.cantidad;
          inv.updatedAt = U().nowISO();
          await DB().reqToPromise(invStore.put(inv));
          await DB().reqToPromise(movStore.add({
            varianteId: d.varianteId, tipo: "salida_venta", cantidad: d.cantidad,
            saldoAnterior, saldoNuevo: inv.existenciaFisica,
            referenciaTipo: "venta", referenciaId: ventaId, usuarioId, motivo: null, createdAt: U().nowISO(),
          }));
        }

        if (turnoId) {
          for (const p of pagos) {
            await DB().reqToPromise(t.objectStore("caja_movimientos").add({
              turnoId, tipo: "venta", metodoPago: p.metodo, monto: p.monto,
              referenciaTipo: "venta", referenciaId: ventaId, usuarioId, fecha: U().nowISO(), notas: "",
            }));
          }
        }
        return { ventaId, folio, total, cambio, subtotal, descuento, items: detalles, pagos };
      }
    );

    await Audit().registrar("venta.creada", "ventas", resultado.ventaId, { folio, total });
    return resultado;
  }

  async function cancelarVenta(ventaId, usuarioId, motivo) {
    const venta = await DB().get("ventas", ventaId);
    if (!venta) throw new Error("Venta no encontrada.");
    if (venta.estado === "cancelada") throw new Error("La venta ya está cancelada.");

    await DB().runTransaction(["ventas", "movimientos", "inventario"], "readwrite", async (t) => {
      const invStore = t.objectStore("inventario");
      const movStore = t.objectStore("movimientos");
      for (const d of venta.items) {
        const inv = (await DB().reqToPromise(invStore.get(d.varianteId))) || { varianteId: d.varianteId, existenciaFisica: 0, reservado: 0 };
        const saldoAnterior = inv.existenciaFisica;
        inv.existenciaFisica += d.cantidad;
        inv.updatedAt = U().nowISO();
        await DB().reqToPromise(invStore.put(inv));
        await DB().reqToPromise(movStore.add({
          varianteId: d.varianteId, tipo: "cancelacion_venta", cantidad: d.cantidad,
          saldoAnterior, saldoNuevo: inv.existenciaFisica,
          referenciaTipo: "venta", referenciaId: ventaId, usuarioId, motivo, createdAt: U().nowISO(),
        }));
      }
      venta.estado = "cancelada";
      venta.canceladaPor = usuarioId;
      venta.canceladaFecha = U().nowISO();
      venta.motivoCancelacion = motivo || "";
      await DB().reqToPromise(t.objectStore("ventas").put(venta));
    });

    await Audit().registrar("venta.cancelada", "ventas", ventaId, { motivo });
    return venta;
  }

  async function listar(filtro) {
    let all = await DB().getAll("ventas");
    if (filtro && filtro.turnoId) all = all.filter((v) => v.turnoId === filtro.turnoId);
    if (filtro && filtro.desde) all = all.filter((v) => new Date(v.createdAt) >= new Date(filtro.desde));
    if (filtro && filtro.hasta) all = all.filter((v) => new Date(v.createdAt) <= new Date(filtro.hasta));
    return all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  async function obtener(id) { return DB().get("ventas", id); }

  global.App = global.App || {};
  global.App.POS = POS;
  global.App.Sales = { calcularTotales, registrarVenta, cancelarVenta, listar, obtener };
})(window);
