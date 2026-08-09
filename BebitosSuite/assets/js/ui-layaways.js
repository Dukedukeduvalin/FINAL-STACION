/* ==========================================================================
   ui-layaways.js — pantalla APARTADOS (Fase 7).
   ========================================================================== */
(function (global) {
  "use strict";
  const U = () => global.App.Util;
  const Auth = () => global.App.Auth;

  let tabActual = "activo";
  const TABS = [
    { id: "activo", label: "Activos" },
    { id: "vencido", label: "Vencidos" },
    { id: "liquidado", label: "Liquidados" },
    { id: "entregado", label: "Entregados" },
    { id: "cancelado", label: "Cancelados" },
  ];

  async function render(container) {
    await global.App.Layaways.detectarVencidos();
    const apartados = await global.App.Layaways.listar(tabActual);
    const clientes = await global.App.Database.getAll("clientes");
    const clientesPorId = new Map(clientes.map((c) => [c.id, c]));

    container.innerHTML = `
      <div class="flex-between">
        <div class="tabs" id="ap-tabs">${TABS.map((t) => `<button data-tab="${t.id}" class="${tabActual === t.id ? "active" : ""}">${t.label}</button>`).join("")}</div>
        <button class="primary" id="ap-nuevo">+ Nuevo</button>
      </div>
      <div class="list" id="ap-list" style="margin-top:10px"></div>`;
    container.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { tabActual = b.dataset.tab; render(container); }));
    container.querySelector("#ap-nuevo").addEventListener("click", () => abrirFormApartado(container));

    const listEl = container.querySelector("#ap-list");
    if (apartados.length === 0) { listEl.innerHTML = `<div class="empty-state"><span class="empty-icon">📎</span>Sin apartados en este estado.</div>`; return; }
    listEl.innerHTML = apartados.map((a) => `
      <button class="list-item" data-id="${a.id}">
        <div class="item-main">
          <div class="item-title">${a.folio} — ${U().escapeHtml(a.productoNombre)}</div>
          <div class="item-sub">${U().escapeHtml(clientesPorId.get(a.clienteId)?.nombre || "Cliente")} · ${U().escapeHtml(a.color)}/${U().escapeHtml(a.tallaNombre)} · vence ${a.fechaLimite ? U().fecha(a.fechaLimite) : "—"}</div>
        </div>
        <div class="item-end">${U().money(a.saldo)}${global.App.UI.badgeEstado(a.estado)}</div>
      </button>`).join("");
    listEl.querySelectorAll("[data-id]").forEach((b) => b.addEventListener("click", () => abrirDetalle(container, Number(b.dataset.id))));
  }

  async function abrirFormApartado(refreshEl) {
    const overlay = U().openModal(`
      <div class="modal-header"><h3>Nuevo apartado</h3></div>
      <label>Cliente * (obligatorio)</label>
      <input id="ap-cliente-buscar" placeholder="Buscar cliente...">
      <div id="ap-cliente-resultados" class="list" style="max-height:120px;overflow-y:auto"></div>
      <div id="ap-cliente-elegido" class="badge info hidden" style="margin-top:6px"></div>
      <label>Producto</label>
      <input id="ap-prod-buscar" placeholder="Buscar producto...">
      <div id="ap-prod-resultados" class="list" style="max-height:160px;overflow-y:auto"></div>
      <div id="ap-variantes"></div>
      <div class="form-grid">
        <div><label>Cantidad</label><input id="ap-cantidad" type="number" min="1" value="1"></div>
        <div><label>Precio unitario</label><input id="ap-precio" type="number" step="0.01"></div>
        <div><label>Anticipo</label><input id="ap-anticipo" type="number" step="0.01" value="0"></div>
        <div><label>Fecha límite</label><input id="ap-fecha" type="date"></div>
      </div>
      <label>Notas</label><textarea id="ap-notas" rows="2"></textarea>
      <button class="primary block" id="ap-guardar" style="margin-top:14px">Crear apartado</button>
    `, { maxWidth: "480px" });

    const fechaDefault = new Date(); fechaDefault.setDate(fechaDefault.getDate() + 15);
    overlay.querySelector("#ap-fecha").value = fechaDefault.toISOString().slice(0, 10);

    let clienteEl = null, varianteEl = null, productoEl = null;

    overlay.querySelector("#ap-cliente-buscar").addEventListener("input", U().debounce(async (e) => {
      const resultados = e.target.value ? await global.App.Customers.listar(e.target.value) : [];
      overlay.querySelector("#ap-cliente-resultados").innerHTML = resultados.slice(0, 5).map((c) => `<button class="list-item" data-cid="${c.id}"><div class="item-main"><div class="item-title">${U().escapeHtml(c.nombre)}</div></div></button>`).join("");
      overlay.querySelectorAll("[data-cid]").forEach((b) => b.addEventListener("click", () => {
        clienteEl = resultados.find((c) => c.id === Number(b.dataset.cid));
        overlay.querySelector("#ap-cliente-elegido").textContent = "Cliente: " + clienteEl.nombre;
        overlay.querySelector("#ap-cliente-elegido").classList.remove("hidden");
        overlay.querySelector("#ap-cliente-resultados").innerHTML = "";
        overlay.querySelector("#ap-cliente-buscar").value = "";
      }));
    }, 200));

    overlay.querySelector("#ap-prod-buscar").addEventListener("input", U().debounce(async (e) => {
      const catalogo = e.target.value ? await global.App.POS.catalogoVisual(e.target.value) : [];
      overlay.querySelector("#ap-prod-resultados").innerHTML = catalogo.slice(0, 6).map((it) => `<button class="list-item" data-pid="${it.producto.id}"><div class="item-main"><div class="item-title">${U().escapeHtml(it.producto.nombre)}</div><div class="item-sub">${U().money(it.producto.precioVenta)}</div></div></button>`).join("");
      overlay.querySelectorAll("[data-pid]").forEach((b) => b.addEventListener("click", () => {
        const item = catalogo.find((it) => it.producto.id === Number(b.dataset.pid));
        productoEl = item.producto;
        overlay.querySelector("#ap-precio").value = item.producto.precioVenta;
        overlay.querySelector("#ap-variantes").innerHTML = `<div class="variant-picker-grid">${item.variantes.map((v) => `<button type="button" class="variant-chip" data-vid="${v.id}">${U().escapeHtml(v.color)} T.${U().escapeHtml(v.tallaNombre)}<span class="vc-stock">${v.disponible} disp.</span></button>`).join("")}</div>`;
        overlay.querySelectorAll("[data-vid]").forEach((chip) => chip.addEventListener("click", () => {
          varianteEl = item.variantes.find((v) => v.id === Number(chip.dataset.vid));
          overlay.querySelectorAll("[data-vid]").forEach((c) => c.classList.remove("selected"));
          chip.classList.add("selected");
        }));
        overlay.querySelector("#ap-prod-resultados").innerHTML = "";
        overlay.querySelector("#ap-prod-buscar").value = item.producto.nombre;
      }));
    }, 200));

    overlay.querySelector("#ap-guardar").addEventListener("click", async () => {
      if (!clienteEl) { U().toast("Selecciona un cliente", "error"); return; }
      if (!varianteEl) { U().toast("Selecciona producto y talla", "error"); return; }
      try {
        await global.App.Layaways.crear({
          clienteId: clienteEl.id, varianteId: varianteEl.id,
          cantidad: Number(overlay.querySelector("#ap-cantidad").value) || 1,
          precio: overlay.querySelector("#ap-precio").value,
          anticipo: overlay.querySelector("#ap-anticipo").value,
          fechaLimite: overlay.querySelector("#ap-fecha").value ? new Date(overlay.querySelector("#ap-fecha").value + "T23:59:59").toISOString() : null,
          notas: overlay.querySelector("#ap-notas").value.trim(),
          usuarioId: Auth().usuarioActual().id,
        });
        overlay.remove();
        U().toast("Apartado creado", "success");
        global.App.UI.go("apartados", {}, { replace: true });
      } catch (err) { U().toast(err.message, "error"); }
    });
  }

  async function abrirDetalle(refreshEl, apartadoId) {
    const apartado = await global.App.Layaways.obtener(apartadoId);
    const cliente = await global.App.Customers.obtener(apartado.clienteId);
    const abonos = await global.App.LayawayPayments.abonosDe(apartadoId);
    const esDueno = Auth().esDueno();

    const overlay = U().openModal(`
      <div class="modal-header"><h3>${apartado.folio}</h3>${global.App.UI.badgeEstado(apartado.estado)}</div>
      <div>${U().escapeHtml(apartado.productoNombre)} ${U().escapeHtml(apartado.modelo || "")} — ${U().escapeHtml(apartado.color)}/${U().escapeHtml(apartado.tallaNombre)} x${apartado.cantidad}</div>
      <div class="text-soft">Cliente: ${U().escapeHtml(cliente?.nombre || "")} · Vence: ${apartado.fechaLimite ? U().fecha(apartado.fechaLimite) : "—"}</div>
      <div class="kpi-row" style="grid-template-columns:repeat(3,1fr);margin-top:10px">
        <div class="kpi"><div class="kpi-value">${U().money(apartado.total)}</div><div class="kpi-label">TOTAL</div></div>
        <div class="kpi"><div class="kpi-value">${U().money(apartado.total - apartado.saldo)}</div><div class="kpi-label">ABONADO</div></div>
        <div class="kpi"><div class="kpi-value">${U().money(apartado.saldo)}</div><div class="kpi-label">SALDO</div></div>
      </div>
      <div class="section-title">Abonos</div>
      <div class="list">${abonos.map((a) => `<div class="list-item"><div class="item-main"><div class="item-title">${a.folio}</div><div class="item-sub">${U().fechaHora(a.fecha)} · ${U().escapeHtml(a.metodoPago)}</div></div><div class="item-end">${U().money(a.importe)}</div></div>`).join("") || `<div class="text-soft" style="font-size:13px">Sin abonos aún.</div>`}</div>
      <div class="actions-row" id="ap-acciones"></div>
    `, { maxWidth: "480px" });

    const acciones = overlay.querySelector("#ap-acciones");
    const botones = [];
    if (apartado.estado !== "cancelado" && apartado.estado !== "entregado") botones.push(`<button class="secondary" id="ap-abono">Registrar abono</button>`);
    botones.push(`<button class="ghost" id="ap-imprimir">Imprimir comprobante</button>`);
    if (esDueno && apartado.estado === "liquidado") botones.push(`<button class="primary" id="ap-entregar">Marcar entregado</button>`);
    if (esDueno && apartado.estado === "vencido") botones.push(`<button class="ghost" id="ap-extender">Extender fecha</button>`);
    if (esDueno && (apartado.estado === "activo" || apartado.estado === "vencido")) botones.push(`<button class="danger" id="ap-cancelar">Cancelar apartado</button>`);
    acciones.innerHTML = botones.join("");

    overlay.querySelector("#ap-imprimir")?.addEventListener("click", async () => {
      const cfg = await global.App.Settings.obtener();
      global.App.Documents.comprobanteApartado(apartado, cliente, abonos, cfg);
    });
    overlay.querySelector("#ap-abono")?.addEventListener("click", () => { overlay.remove(); abrirFormAbono(refreshEl, apartado); });
    overlay.querySelector("#ap-entregar")?.addEventListener("click", async () => {
      const ok = await U().confirmDialog({ title: "Entregar mercancía", message: "Se descontará la existencia física y se liberará la reserva." });
      if (!ok) return;
      await global.App.Layaways.entregar(apartadoId, Auth().usuarioActual().id);
      overlay.remove(); U().toast("Apartado entregado", "success"); global.App.UI.go("apartados", {}, { replace: true });
    });
    overlay.querySelector("#ap-extender")?.addEventListener("click", async () => {
      const nueva = prompt("Nueva fecha límite (AAAA-MM-DD):", apartado.fechaLimite ? apartado.fechaLimite.slice(0, 10) : "");
      if (!nueva) return;
      await global.App.Layaways.extender(apartadoId, new Date(nueva + "T23:59:59").toISOString(), Auth().usuarioActual().id);
      overlay.remove(); U().toast("Fecha extendida", "success"); global.App.UI.go("apartados", {}, { replace: true });
    });
    overlay.querySelector("#ap-cancelar")?.addEventListener("click", async () => {
      const ok = await U().confirmDialog({ title: "Cancelar apartado", message: "Se liberará la mercancía reservada. Esta acción queda registrada.", danger: true, requireText: "CANCELAR" });
      if (!ok) return;
      const motivo = prompt("Motivo de cancelación:") || "";
      await global.App.Layaways.cancelar(apartadoId, Auth().usuarioActual().id, motivo);
      overlay.remove(); U().toast("Apartado cancelado", "success"); global.App.UI.go("apartados", {}, { replace: true });
    });
  }

  function abrirFormAbono(refreshEl, apartado) {
    const overlay = U().openModal(`
      <div class="modal-header"><h3>Registrar abono — ${apartado.folio}</h3></div>
      <div class="text-soft">Saldo actual: <b>${U().money(apartado.saldo)}</b></div>
      <label>Importe</label><input id="ab-importe" type="number" step="0.01" max="${apartado.saldo}">
      <label>Método de pago</label>
      <select id="ab-metodo"><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="tarjeta">Tarjeta</option><option value="otro">Otro</option></select>
      <label>Referencia</label><input id="ab-referencia">
      <label>Notas</label><input id="ab-notas">
      <button class="primary block" id="ab-guardar" style="margin-top:14px">Registrar abono</button>
    `, { maxWidth: "380px" });
    overlay.querySelector("#ab-guardar").addEventListener("click", async () => {
      try {
        const turno = await global.App.CashRegister.turnoAbierto();
        const res = await global.App.LayawayPayments.registrarAbono(apartado.id, {
          importe: overlay.querySelector("#ab-importe").value,
          metodoPago: overlay.querySelector("#ab-metodo").value,
          referencia: overlay.querySelector("#ab-referencia").value.trim(),
          notas: overlay.querySelector("#ab-notas").value.trim(),
          usuarioId: Auth().usuarioActual().id,
          turnoId: turno ? turno.id : null,
        });
        overlay.remove();
        U().toast(`Abono ${res.folio} registrado`, "success");
        const cliente = await global.App.Customers.obtener(apartado.clienteId);
        const cfg = await global.App.Settings.obtener();
        const abonoGuardado = (await global.App.LayawayPayments.abonosDe(apartado.id))[0];
        global.App.Documents.comprobanteAbono(res.apartado, abonoGuardado, res.saldoAnterior, res.saldoNuevo, cfg);
        global.App.UI.go("apartados", {}, { replace: true });
      } catch (err) { U().toast(err.message, "error"); }
    });
  }

  global.App = global.App || {};
  global.App.UI.registerScreen("apartados", { title: "Apartados", render });
})(window);
