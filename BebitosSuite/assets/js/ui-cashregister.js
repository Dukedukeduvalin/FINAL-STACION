/* ==========================================================================
   ui-cashregister.js — pantalla CAJA (Fase 9).
   ========================================================================== */
(function (global) {
  "use strict";
  const U = () => global.App.Util;
  const Auth = () => global.App.Auth;

  async function render(container) {
    const turno = await global.App.CashRegister.turnoAbierto();
    if (!turno) return renderSinTurno(container);
    return renderConTurno(container, turno);
  }

  function renderSinTurno(container) {
    const esDueno = Auth().esDueno();
    container.innerHTML = `
      <div class="card" style="text-align:center">
        <div style="font-size:40px">💵</div>
        <h3>No hay caja abierta</h3>
        ${esDueno ? `
          <label>Monto inicial</label>
          <input id="caja-monto" type="number" step="0.01" value="0" style="max-width:220px;margin:0 auto">
          <button class="primary block" id="caja-abrir" style="margin-top:14px;max-width:260px;margin-left:auto;margin-right:auto">Abrir caja</button>
        ` : `<p class="text-soft">Pide al dueño/a que abra la caja para empezar a vender con corte.</p>`}
      </div>
      <div class="section-title">Historial de cortes</div>
      <div id="caja-historial" class="list"></div>`;
    if (esDueno) {
      container.querySelector("#caja-abrir").addEventListener("click", async () => {
        try {
          await global.App.CashRegister.abrirTurno(Auth().usuarioActual().id, container.querySelector("#caja-monto").value);
          U().toast("Caja abierta", "success");
          global.App.UI.go("caja", {}, { replace: true });
        } catch (err) { U().toast(err.message, "error"); }
      });
    }
    renderHistorial(container.querySelector("#caja-historial"));
  }

  async function renderConTurno(container, turno) {
    const esDueno = Auth().esDueno();
    const resumen = await global.App.CashRegister.resumenActual(turno.id);
    container.innerHTML = `
      <div class="badge ok" style="margin-bottom:10px">Caja abierta desde ${U().fechaHora(turno.fechaApertura)}</div>
      <div class="kpi-row" style="grid-template-columns:repeat(2,1fr)">
        <div class="kpi"><div class="kpi-value">${U().money(resumen.totalVentas)}</div><div class="kpi-label">VENTAS</div></div>
        <div class="kpi"><div class="kpi-value">${U().money(resumen.totalAbonos)}</div><div class="kpi-label">ABONOS</div></div>
        <div class="kpi"><div class="kpi-value">${U().money(resumen.ingresos)}</div><div class="kpi-label">INGRESOS</div></div>
        <div class="kpi"><div class="kpi-value">${U().money(resumen.egresos)}</div><div class="kpi-label">EGRESOS</div></div>
      </div>
      <div class="card" style="margin-top:10px">
        <div class="flex-between"><span>Efectivo esperado</span><b>${U().money(resumen.efectivoEsperado)}</b></div>
      </div>
      ${esDueno ? `
        <div class="actions-row">
          <button class="ghost" id="caja-ingreso">+ Ingreso</button>
          <button class="ghost" id="caja-egreso">- Egreso</button>
          <button class="danger" id="caja-cerrar">Cerrar caja</button>
        </div>` : ""}
      <div class="section-title">Movimientos del turno</div>
      <div class="table-scroll"><table class="simple-table">
        <tr><th>Hora</th><th>Tipo</th><th>Método</th><th>Monto</th></tr>
        ${resumen.movs.map((m) => `<tr><td>${U().fechaHora(m.fecha)}</td><td>${m.tipo}</td><td>${m.metodoPago}</td><td>${U().money(m.monto)}</td></tr>`).join("") || `<tr><td colspan="4">Sin movimientos aún</td></tr>`}
      </table></div>`;

    if (esDueno) {
      container.querySelector("#caja-ingreso").addEventListener("click", () => abrirMovimiento(container, turno.id, "ingreso"));
      container.querySelector("#caja-egreso").addEventListener("click", () => abrirMovimiento(container, turno.id, "egreso"));
      container.querySelector("#caja-cerrar").addEventListener("click", () => abrirCierre(container, turno, resumen));
    }
  }

  function abrirMovimiento(refreshEl, turnoId, tipo) {
    const overlay = U().openModal(`
      <div class="modal-header"><h3>${tipo === "ingreso" ? "Registrar ingreso" : "Registrar egreso"}</h3></div>
      <label>Monto</label><input id="mv-monto" type="number" step="0.01">
      <label>Notas</label><input id="mv-notas" placeholder="Motivo">
      <button class="primary block" id="mv-guardar" style="margin-top:14px">Guardar</button>
    `, { maxWidth: "360px" });
    overlay.querySelector("#mv-guardar").addEventListener("click", async () => {
      try {
        await global.App.CashRegister.registrarMovimiento(turnoId, {
          tipo, monto: overlay.querySelector("#mv-monto").value, notas: overlay.querySelector("#mv-notas").value.trim(),
          usuarioId: Auth().usuarioActual().id,
        });
        overlay.remove();
        U().toast("Movimiento registrado", "success");
        global.App.UI.go("caja", {}, { replace: true });
      } catch (err) { U().toast(err.message, "error"); }
    });
  }

  function abrirCierre(refreshEl, turno, resumen) {
    const overlay = U().openModal(`
      <div class="modal-header"><h3>Cerrar caja</h3></div>
      <div class="flex-between"><span>Efectivo esperado</span><b>${U().money(resumen.efectivoEsperado)}</b></div>
      <label>Efectivo contado</label><input id="cz-contado" type="number" step="0.01" value="${resumen.efectivoEsperado.toFixed(2)}">
      <div class="flex-between" id="cz-diferencia" style="margin-top:8px"><span>Diferencia</span><b>${U().money(0)}</b></div>
      <button class="danger block" id="cz-confirmar" style="margin-top:14px">Confirmar cierre</button>
    `, { maxWidth: "380px" });
    const actualizar = () => {
      const contado = Number(overlay.querySelector("#cz-contado").value) || 0;
      overlay.querySelector("#cz-diferencia b").textContent = U().money(contado - resumen.efectivoEsperado);
    };
    overlay.querySelector("#cz-contado").addEventListener("input", actualizar);
    overlay.querySelector("#cz-confirmar").addEventListener("click", async () => {
      const ok = await U().confirmDialog({ title: "Cerrar caja", message: "Esta acción no se puede deshacer. Se generará el corte.", danger: true });
      if (!ok) return;
      const turnoCerrado = await global.App.CashRegister.cerrarTurno(turno.id, { efectivoContado: overlay.querySelector("#cz-contado").value, usuarioId: Auth().usuarioActual().id });
      overlay.remove();
      U().toast(`Corte ${turnoCerrado.folioCorte} generado`, "success");
      const cfg = await global.App.Settings.obtener();
      global.App.Documents.corteCaja(turnoCerrado, turnoCerrado.resumen, Auth().usuarioActual(), cfg);
      global.App.UI.go("caja", {}, { replace: true });
    });
  }

  async function renderHistorial(el) {
    const turnos = (await global.App.CashRegister.listarTurnos()).filter((t) => t.estado === "cerrado").slice(0, 20);
    el.innerHTML = turnos.map((t) => `
      <button class="list-item" data-id="${t.id}">
        <div class="item-main"><div class="item-title">${t.folioCorte}</div><div class="item-sub">${U().fecha(t.fechaCierre)} · diferencia ${U().money(t.diferencia)}</div></div>
        <div class="item-end">${U().money(t.montoCierre)}</div>
      </button>`).join("") || `<div class="text-soft" style="font-size:13px">Sin cortes anteriores.</div>`;
    el.querySelectorAll("[data-id]").forEach((b) => b.addEventListener("click", async () => {
      const turno = turnos.find((t) => t.id === Number(b.dataset.id));
      const cfg = await global.App.Settings.obtener();
      global.App.Documents.corteCaja(turno, turno.resumen, Auth().usuarioActual(), cfg);
    }));
  }

  global.App = global.App || {};
  global.App.UI.registerScreen("caja", { title: "Caja", render });
})(window);
