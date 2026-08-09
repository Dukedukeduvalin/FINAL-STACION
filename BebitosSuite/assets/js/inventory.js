/* ==========================================================================
   App.Inventory — existencia física / reservado / disponible + kardex.
   Fase 4. Único camino de escritura de `inventario`: aplicarMovimiento().
   Nunca hay un cambio a inventario sin su fila de movimiento (misma
   transacción), igual que el sistema-comercial (Supabase) ya existente.
   ========================================================================== */
(function (global) {
  "use strict";
  const DB = () => global.App.Database;
  const U = () => global.App.Util;
  const Audit = () => global.App.Audit;

  const TIPOS = {
    ENTRADA_COMPRA: "entrada_compra",
    SALIDA_VENTA: "salida_venta",
    RESERVA_APARTADO: "reserva_apartado",
    LIBERACION_APARTADO: "liberacion_apartado",
    ENTREGA_APARTADO: "entrega_apartado",
    AJUSTE_POSITIVO: "ajuste_positivo",
    AJUSTE_NEGATIVO: "ajuste_negativo",
    CANCELACION_VENTA: "cancelacion_venta",
  };

  /** Núcleo transaccional: aplica un delta a existenciaFisica y/o reservado
   * de una variante, valida no-negatividad, y escribe el movimiento en la
   * misma transacción. Lanza error (y aborta) si la operación es inválida. */
  async function _aplicar(varianteId, deltaExistencia, deltaReservado, tipo, opts) {
    opts = opts || {};
    return DB().runTransaction(["inventario", "movimientos"], "readwrite", async (t) => {
      const invStore = t.objectStore("inventario");
      const inv = (await DB().reqToPromise(invStore.get(varianteId))) || { varianteId, existenciaFisica: 0, reservado: 0 };
      const saldoAnterior = inv.existenciaFisica;
      const nuevaExistencia = inv.existenciaFisica + (deltaExistencia || 0);
      const nuevoReservado = inv.reservado + (deltaReservado || 0);
      if (nuevaExistencia < 0) throw new Error("Existencia insuficiente para esta operación.");
      if (nuevoReservado < 0) throw new Error("No hay suficiente cantidad reservada para liberar.");
      if (nuevaExistencia - nuevoReservado < 0) throw new Error("La operación dejaría el disponible en negativo.");
      inv.existenciaFisica = nuevaExistencia;
      inv.reservado = nuevoReservado;
      inv.updatedAt = U().nowISO();
      await DB().reqToPromise(invStore.put(inv));
      await DB().reqToPromise(t.objectStore("movimientos").add({
        varianteId,
        tipo,
        cantidad: Math.abs(deltaExistencia || deltaReservado || 0),
        saldoAnterior,
        saldoNuevo: nuevaExistencia,
        referenciaTipo: opts.referenciaTipo || null,
        referenciaId: opts.referenciaId != null ? opts.referenciaId : null,
        usuarioId: opts.usuarioId != null ? opts.usuarioId : null,
        motivo: opts.motivo || null,
        createdAt: U().nowISO(),
      }));
      return inv;
    });
  }

  async function obtener(varianteId) {
    return (await DB().get("inventario", varianteId)) || { varianteId, existenciaFisica: 0, reservado: 0 };
  }

  async function disponible(varianteId) {
    const inv = await obtener(varianteId);
    return inv.existenciaFisica - inv.reservado;
  }

  async function entradaCompra(varianteId, cantidad, opts) {
    return _aplicar(varianteId, cantidad, 0, TIPOS.ENTRADA_COMPRA, opts);
  }

  async function salidaVenta(varianteId, cantidad, opts) {
    const disp = await disponible(varianteId);
    if (disp < cantidad && !(opts && opts.autorizadoSinStock)) {
      throw new Error("No hay disponible suficiente para vender esta cantidad.");
    }
    return _aplicar(varianteId, -cantidad, 0, TIPOS.SALIDA_VENTA, opts);
  }

  async function cancelacionVenta(varianteId, cantidad, opts) {
    return _aplicar(varianteId, cantidad, 0, TIPOS.CANCELACION_VENTA, opts);
  }

  async function reservarApartado(varianteId, cantidad, opts) {
    const disp = await disponible(varianteId);
    if (disp < cantidad) throw new Error("No hay disponible suficiente para apartar esta cantidad.");
    return _aplicar(varianteId, 0, cantidad, TIPOS.RESERVA_APARTADO, opts);
  }

  async function liberarReserva(varianteId, cantidad, opts) {
    return _aplicar(varianteId, 0, -cantidad, TIPOS.LIBERACION_APARTADO, opts);
  }

  async function entregarApartado(varianteId, cantidad, opts) {
    return _aplicar(varianteId, -cantidad, -cantidad, TIPOS.ENTREGA_APARTADO, opts);
  }

  async function ajusteManual(varianteId, cantidad, positivo, opts) {
    if (!opts || !opts.motivo) throw new Error("El ajuste manual requiere un motivo.");
    return _aplicar(varianteId, positivo ? cantidad : -cantidad, 0, positivo ? TIPOS.AJUSTE_POSITIVO : TIPOS.AJUSTE_NEGATIVO, opts);
  }

  async function kardex(varianteId) {
    const movs = await DB().getAllByIndex("movimientos", "varianteId", varianteId);
    return movs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  /** Vista completa de inventario (todas las variantes) con datos de
   * producto/talla, lista para filtrar en la pantalla de Inventario. */
  async function vistaCompleta() {
    const [variantes, productos, tallas, inv] = await Promise.all([
      DB().getAll("variantes"),
      DB().getAll("productos"),
      DB().getAll("tallas"),
      DB().getAll("inventario"),
    ]);
    const productosPorId = new Map(productos.map((p) => [p.id, p]));
    const tallasPorId = new Map(tallas.map((t) => [t.id, t]));
    const invPorVariante = new Map(inv.map((i) => [i.varianteId, i]));
    return variantes.map((v) => {
      const producto = productosPorId.get(v.productoId) || {};
      const talla = tallasPorId.get(v.tallaId);
      const i = invPorVariante.get(v.id) || { existenciaFisica: 0, reservado: 0 };
      const disponibleN = i.existenciaFisica - i.reservado;
      let estado = "normal";
      if (disponibleN <= 0) estado = "agotado";
      else if (disponibleN <= (producto.stockMinimo || 0)) estado = "bajo_stock";
      return {
        varianteId: v.id,
        productoId: producto.id,
        productoNombre: producto.nombre,
        modelo: producto.modelo,
        sku: producto.sku,
        categoriaId: producto.categoriaId,
        proveedorId: producto.proveedorId,
        fotoId: producto.fotoId,
        color: v.color,
        tallaId: v.tallaId,
        tallaNombre: talla ? talla.nombre : "—",
        stockMinimo: producto.stockMinimo || 0,
        existenciaFisica: i.existenciaFisica,
        reservado: i.reservado,
        disponible: disponibleN,
        estado,
        activo: producto.activo !== false,
      };
    });
  }

  global.App = global.App || {};
  global.App.Inventory = {
    TIPOS, obtener, disponible,
    entradaCompra, salidaVenta, cancelacionVenta,
    reservarApartado, liberarReserva, entregarApartado,
    ajusteManual, kardex, vistaCompleta,
  };
})(window);
