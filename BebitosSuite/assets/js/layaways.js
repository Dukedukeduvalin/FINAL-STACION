/* ==========================================================================
   App.Layaways / App.LayawayPayments — apartados y abonos (Fase 7).
   Uno de los módulos más importantes del negocio (spec §29).
   ========================================================================== */
(function (global) {
  "use strict";
  const DB = () => global.App.Database;
  const U = () => global.App.Util;
  const Audit = () => global.App.Audit;

  const ESTADOS = ["activo", "liquidado", "vencido", "cancelado", "entregado"];

  async function crear({ clienteId, varianteId, cantidad, precio, anticipo, fechaLimite, notas, usuarioId }) {
    if (!clienteId) throw new Error("El cliente es obligatorio para un apartado.");
    if (!varianteId || !cantidad || cantidad <= 0) throw new Error("Selecciona producto, talla y cantidad.");
    const variante = await DB().get("variantes", varianteId);
    if (!variante) throw new Error("La variante seleccionada ya no existe.");
    const producto = await DB().get("productos", variante.productoId);
    const talla = await DB().get("tallas", variante.tallaId);

    const total = Number(precio) * cantidad;
    const anticipoNum = Math.min(Number(anticipo) || 0, total);
    const saldo = total - anticipoNum;

    const folio = await DB().siguienteFolio("apartados", "AP-", 6);
    let folioAbono = null;
    if (anticipoNum > 0) folioAbono = await DB().siguienteFolio("abonos", "REC-", 6);

    const resultado = await DB().runTransaction(
      ["apartados", "abonos", "inventario", "movimientos"],
      "readwrite",
      async (t) => {
        const invStore = t.objectStore("inventario");
        const movStore = t.objectStore("movimientos");
        const inv = (await DB().reqToPromise(invStore.get(varianteId))) || { varianteId, existenciaFisica: 0, reservado: 0 };
        const disponible = inv.existenciaFisica - inv.reservado;
        if (disponible < cantidad) throw new Error("No hay disponible suficiente para apartar esta cantidad.");
        inv.reservado += cantidad;
        inv.updatedAt = U().nowISO();
        await DB().reqToPromise(invStore.put(inv));

        const apartadoId = await DB().reqToPromise(t.objectStore("apartados").add({
          folio, clienteId, varianteId,
          productoNombre: producto.nombre, modelo: producto.modelo || "", color: variante.color,
          tallaNombre: talla ? talla.nombre : "—",
          cantidad, precio: Number(precio), total, anticipo: anticipoNum, saldo,
          fecha: U().nowISO(), fechaLimite: fechaLimite || null,
          estado: saldo <= 0 ? "liquidado" : "activo",
          notas: notas || "", usuarioId, createdAt: U().nowISO(), historial: [],
        }));

        await DB().reqToPromise(movStore.add({
          varianteId, tipo: "reserva_apartado", cantidad,
          saldoAnterior: inv.existenciaFisica, saldoNuevo: inv.existenciaFisica,
          referenciaTipo: "apartado", referenciaId: apartadoId, usuarioId, motivo: null, createdAt: U().nowISO(),
        }));

        if (anticipoNum > 0) {
          await DB().reqToPromise(t.objectStore("abonos").add({
            apartadoId, folio: folioAbono, fecha: U().nowISO(), importe: anticipoNum,
            usuarioId, metodoPago: "efectivo", referencia: "", notas: "Anticipo inicial",
          }));
        }
        return { apartadoId, folio };
      }
    );

    await Audit().registrar("apartado.creado", "apartados", resultado.apartadoId, { folio, total, anticipo: anticipoNum });
    return resultado;
  }

  async function registrarAbono(apartadoId, { importe, metodoPago, referencia, notas, usuarioId, turnoId }) {
    const apartado = await DB().get("apartados", apartadoId);
    if (!apartado) throw new Error("Apartado no encontrado.");
    if (apartado.estado === "cancelado" || apartado.estado === "entregado") {
      throw new Error("No se pueden registrar abonos en un apartado cancelado o ya entregado.");
    }
    const importeNum = Number(importe);
    if (!importeNum || importeNum <= 0) throw new Error("Importe de abono inválido.");
    if (importeNum > apartado.saldo + 0.009) throw new Error("El abono no puede ser mayor al saldo pendiente.");

    const folio = await DB().siguienteFolio("abonos", "REC-", 6);
    const saldoAnterior = apartado.saldo;
    const saldoNuevo = Math.max(0, saldoAnterior - importeNum);

    await DB().runTransaction(["apartados", "abonos", "caja_movimientos"], "readwrite", async (t) => {
      await DB().reqToPromise(t.objectStore("abonos").add({
        apartadoId, folio, fecha: U().nowISO(), importe: importeNum,
        usuarioId, metodoPago: metodoPago || "efectivo", referencia: referencia || "", notas: notas || "",
      }));
      apartado.saldo = saldoNuevo;
      if (saldoNuevo <= 0 && (apartado.estado === "activo" || apartado.estado === "vencido")) {
        apartado.estado = "liquidado";
      }
      await DB().reqToPromise(t.objectStore("apartados").put(apartado));
      if (turnoId) {
        await DB().reqToPromise(t.objectStore("caja_movimientos").add({
          turnoId, tipo: "abono", metodoPago: metodoPago || "efectivo", monto: importeNum,
          referenciaTipo: "apartado", referenciaId: apartadoId, usuarioId, fecha: U().nowISO(), notas: "",
        }));
      }
    });

    await Audit().registrar("abono.registrado", "abonos", apartadoId, { folio, importe: importeNum });
    return { folio, saldoAnterior, saldoNuevo, apartado };
  }

  async function entregar(apartadoId, usuarioId) {
    const apartado = await DB().get("apartados", apartadoId);
    if (!apartado) throw new Error("Apartado no encontrado.");
    if (apartado.estado !== "liquidado") throw new Error("Sólo se puede entregar un apartado ya liquidado (saldo en cero).");

    await DB().runTransaction(["apartados", "inventario", "movimientos"], "readwrite", async (t) => {
      const invStore = t.objectStore("inventario");
      const movStore = t.objectStore("movimientos");
      const inv = await DB().reqToPromise(invStore.get(apartado.varianteId));
      const saldoAnterior = inv.existenciaFisica;
      inv.existenciaFisica -= apartado.cantidad;
      inv.reservado -= apartado.cantidad;
      inv.updatedAt = U().nowISO();
      await DB().reqToPromise(invStore.put(inv));
      await DB().reqToPromise(movStore.add({
        varianteId: apartado.varianteId, tipo: "entrega_apartado", cantidad: apartado.cantidad,
        saldoAnterior, saldoNuevo: inv.existenciaFisica,
        referenciaTipo: "apartado", referenciaId: apartadoId, usuarioId, motivo: null, createdAt: U().nowISO(),
      }));
      apartado.estado = "entregado";
      apartado.entregadoPor = usuarioId;
      apartado.entregadoFecha = U().nowISO();
      await DB().reqToPromise(t.objectStore("apartados").put(apartado));
    });

    await Audit().registrar("apartado.entregado", "apartados", apartadoId, {});
    return apartado;
  }

  async function cancelar(apartadoId, usuarioId, motivo) {
    const apartado = await DB().get("apartados", apartadoId);
    if (!apartado) throw new Error("Apartado no encontrado.");
    if (apartado.estado === "entregado") throw new Error("No se puede cancelar un apartado ya entregado.");
    if (apartado.estado === "cancelado") throw new Error("El apartado ya está cancelado.");

    await DB().runTransaction(["apartados", "inventario", "movimientos"], "readwrite", async (t) => {
      const invStore = t.objectStore("inventario");
      const movStore = t.objectStore("movimientos");
      const inv = await DB().reqToPromise(invStore.get(apartado.varianteId));
      const saldoAnterior = inv.existenciaFisica;
      inv.reservado = Math.max(0, inv.reservado - apartado.cantidad);
      inv.updatedAt = U().nowISO();
      await DB().reqToPromise(invStore.put(inv));
      await DB().reqToPromise(movStore.add({
        varianteId: apartado.varianteId, tipo: "liberacion_apartado", cantidad: apartado.cantidad,
        saldoAnterior, saldoNuevo: inv.existenciaFisica,
        referenciaTipo: "apartado", referenciaId: apartadoId, usuarioId, motivo: motivo || "cancelacion", createdAt: U().nowISO(),
      }));
      apartado.estado = "cancelado";
      apartado.canceladoPor = usuarioId;
      apartado.canceladoFecha = U().nowISO();
      apartado.motivoCancelacion = motivo || "";
      await DB().reqToPromise(t.objectStore("apartados").put(apartado));
    });

    await Audit().registrar("apartado.cancelado", "apartados", apartadoId, { motivo });
    return apartado;
  }

  async function extender(apartadoId, nuevaFechaLimite, usuarioId) {
    const apartado = await DB().get("apartados", apartadoId);
    if (!apartado) throw new Error("Apartado no encontrado.");
    apartado.fechaLimite = nuevaFechaLimite;
    if (apartado.estado === "vencido") apartado.estado = "activo";
    await DB().put("apartados", apartado);
    await Audit().registrar("apartado.extendido", "apartados", apartadoId, { nuevaFechaLimite });
    return apartado;
  }

  /** Marca como "vencido" cualquier apartado activo cuya fecha límite ya
   * pasó y que sigue con saldo pendiente. No libera mercancía automático:
   * el dueño decide (extender / cancelar / liberar producto). */
  async function detectarVencidos() {
    const all = await DB().getAll("apartados");
    const ahora = Date.now();
    const afectados = [];
    for (const a of all) {
      if (a.estado === "activo" && a.fechaLimite && a.saldo > 0 && new Date(a.fechaLimite).getTime() < ahora) {
        a.estado = "vencido";
        await DB().put("apartados", a);
        afectados.push(a.id);
      }
    }
    return afectados;
  }

  async function listar(filtroEstado) {
    let all = await DB().getAll("apartados");
    if (filtroEstado) all = all.filter((a) => a.estado === filtroEstado);
    return all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  async function obtener(id) { return DB().get("apartados", id); }

  async function abonosDe(apartadoId) {
    const all = await DB().getAllByIndex("abonos", "apartadoId", apartadoId);
    return all.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  }

  global.App = global.App || {};
  global.App.Layaways = {
    ESTADOS, crear, entregar, cancelar, extender, detectarVencidos, listar, obtener,
  };
  global.App.LayawayPayments = { registrarAbono, abonosDe };
})(window);
