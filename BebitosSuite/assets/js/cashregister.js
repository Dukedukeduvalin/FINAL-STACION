/* ==========================================================================
   App.CashRegister — apertura/cierre de caja y cortes (Fase 9).
   Un solo turno abierto a la vez (una sola caja física en BEBITOS).
   ========================================================================== */
(function (global) {
  "use strict";
  const DB = () => global.App.Database;
  const U = () => global.App.Util;
  const Audit = () => global.App.Audit;

  async function turnoAbierto() {
    const all = await DB().getAllByIndex("caja_turnos", "estado", "abierto");
    return all[0] || null;
  }

  async function abrirTurno(usuarioId, montoApertura) {
    const abierto = await turnoAbierto();
    if (abierto) throw new Error("Ya hay un turno de caja abierto.");
    const id = await DB().add("caja_turnos", {
      usuarioId, fechaApertura: U().nowISO(), montoApertura: Number(montoApertura) || 0,
      fechaCierre: null, montoCierre: null, estado: "abierto",
      efectivoEsperado: null, efectivoContado: null, diferencia: null, folioCorte: null,
    });
    await Audit().registrar("caja.abierta", "caja_turnos", id, { montoApertura });
    return DB().get("caja_turnos", id);
  }

  async function registrarMovimiento(turnoId, { tipo, metodoPago, monto, notas, usuarioId }) {
    if (tipo !== "ingreso" && tipo !== "egreso") throw new Error("Tipo de movimiento de caja inválido.");
    const montoNum = Number(monto);
    if (!montoNum || montoNum <= 0) throw new Error("Monto inválido.");
    const id = await DB().add("caja_movimientos", {
      turnoId, tipo, metodoPago: metodoPago || "efectivo", monto: montoNum,
      referenciaTipo: "manual", referenciaId: null, usuarioId, fecha: U().nowISO(), notas: notas || "",
    });
    await Audit().registrar("caja." + tipo, "caja_movimientos", id, { monto: montoNum });
    return id;
  }

  async function movimientosDeTurno(turnoId) {
    const all = await DB().getAllByIndex("caja_movimientos", "turnoId", turnoId);
    return all.sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
  }

  function _resumen(movs, montoApertura) {
    const sum = (tipo, metodo) => movs.filter((m) => m.tipo === tipo && (!metodo || m.metodoPago === metodo)).reduce((s, m) => s + m.monto, 0);
    const ventasEfectivo = sum("venta", "efectivo");
    const ventasTransferencia = sum("venta", "transferencia");
    const ventasTarjeta = sum("venta", "tarjeta");
    const ventasOtro = sum("venta", "otro");
    const abonosEfectivo = sum("abono", "efectivo");
    const abonosTransferencia = sum("abono", "transferencia");
    const abonosTarjeta = sum("abono", "tarjeta");
    const abonosOtro = sum("abono", "otro");
    const ingresos = sum("ingreso");
    const egresos = sum("egreso");
    const efectivoEsperado = montoApertura + ventasEfectivo + abonosEfectivo + ingresos - egresos;
    return {
      ventasEfectivo, ventasTransferencia, ventasTarjeta, ventasOtro,
      abonosEfectivo, abonosTransferencia, abonosTarjeta, abonosOtro,
      ingresos, egresos, efectivoEsperado,
      totalVentas: ventasEfectivo + ventasTransferencia + ventasTarjeta + ventasOtro,
      totalAbonos: abonosEfectivo + abonosTransferencia + abonosTarjeta + abonosOtro,
    };
  }

  async function resumenActual(turnoId) {
    const turno = await DB().get("caja_turnos", turnoId);
    const movs = await movimientosDeTurno(turnoId);
    return { turno, movs, ..._resumen(movs, turno.montoApertura) };
  }

  async function cerrarTurno(turnoId, { efectivoContado, usuarioId }) {
    const turno = await DB().get("caja_turnos", turnoId);
    if (!turno) throw new Error("Turno no encontrado.");
    if (turno.estado === "cerrado") throw new Error("Este turno ya fue cerrado.");
    const movs = await movimientosDeTurno(turnoId);
    const resumen = _resumen(movs, turno.montoApertura);
    const contado = Number(efectivoContado) || 0;
    const folioCorte = await DB().siguienteFolio("cortes", "CC-", 6);

    turno.fechaCierre = U().nowISO();
    turno.montoCierre = contado;
    turno.estado = "cerrado";
    turno.efectivoEsperado = resumen.efectivoEsperado;
    turno.efectivoContado = contado;
    turno.diferencia = contado - resumen.efectivoEsperado;
    turno.folioCorte = folioCorte;
    turno.resumen = resumen;
    turno.cerradoPor = usuarioId;
    await DB().put("caja_turnos", turno);

    await Audit().registrar("caja.cerrada", "caja_turnos", turnoId, { folioCorte, diferencia: turno.diferencia });
    return turno;
  }

  async function listarTurnos() {
    const all = await DB().getAll("caja_turnos");
    return all.sort((a, b) => new Date(b.fechaApertura) - new Date(a.fechaApertura));
  }

  async function obtenerTurno(id) { return DB().get("caja_turnos", id); }

  global.App = global.App || {};
  global.App.CashRegister = {
    turnoAbierto, abrirTurno, registrarMovimiento, movimientosDeTurno,
    resumenActual, cerrarTurno, listarTurnos, obtenerTurno,
  };
})(window);
