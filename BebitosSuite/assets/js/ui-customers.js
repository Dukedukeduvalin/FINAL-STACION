/* ==========================================================================
   ui-customers.js — pantalla CLIENTES (Fase 6).
   ========================================================================== */
(function (global) {
  "use strict";
  const U = () => global.App.Util;

  async function render(container, params) {
    if (params && params.clienteId) return renderFicha(container, params.clienteId);
    const clientes = await global.App.Customers.listar();
    container.innerHTML = `
      <div class="search-bar">
        <input id="cli-buscar" placeholder="Buscar por nombre o teléfono...">
        <button class="primary" id="cli-nuevo">+ Nuevo</button>
      </div>
      <div class="list" id="cli-list"></div>`;
    container.querySelector("#cli-nuevo").addEventListener("click", () => abrirForm(container));
    container.querySelector("#cli-buscar").addEventListener("input", global.App.Util.debounce(async (e) => {
      const resultados = await global.App.Customers.listar(e.target.value);
      pintarLista(container, resultados);
    }, 200));
    pintarLista(container, clientes);
  }

  function pintarLista(container, clientes) {
    const listEl = container.querySelector("#cli-list");
    if (clientes.length === 0) { listEl.innerHTML = `<div class="empty-state"><span class="empty-icon">👥</span>Sin clientes registrados.</div>`; return; }
    listEl.innerHTML = clientes.map((c) => `
      <button class="list-item" data-go="${c.id}">
        <div class="thumb-fallback">🙂</div>
        <div class="item-main"><div class="item-title">${U().escapeHtml(c.nombre)}</div><div class="item-sub">${U().escapeHtml(c.telefono || "Sin teléfono")}</div></div>
      </button>`).join("");
    listEl.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => global.App.UI.go("clientes", { clienteId: Number(b.dataset.go) })));
  }

  async function renderFicha(container, clienteId) {
    const cliente = await global.App.Customers.obtener(clienteId);
    const resumen = await global.App.Customers.resumen(clienteId);
    container.innerHTML = `
      <div class="card">
        <div class="flex-between">
          <div>
            <h2 style="margin:0">${U().escapeHtml(cliente.nombre)}</h2>
            <div class="text-soft">${U().escapeHtml(cliente.telefono || "")} ${cliente.whatsapp ? "· WhatsApp " + U().escapeHtml(cliente.whatsapp) : ""}</div>
          </div>
          <button class="ghost" id="cli-editar">Editar</button>
        </div>
        ${cliente.whatsapp ? `<a href="https://wa.me/${cliente.whatsapp.replace(/\D/g, "")}" target="_blank"><button class="secondary" style="margin-top:10px">Abrir WhatsApp</button></a><div class="text-soft" style="font-size:11px;margin-top:4px">Requiere conexión a internet; el sistema no depende de esto.</div>` : ""}
      </div>
      <div class="kpi-row" style="grid-template-columns:repeat(3,1fr)">
        <div class="kpi"><div class="kpi-value">${U().money(resumen.montoAcumulado)}</div><div class="kpi-label">ACUMULADO</div></div>
        <div class="kpi"><div class="kpi-value">${U().money(resumen.saldoPendiente)}</div><div class="kpi-label">SALDO PENDIENTE</div></div>
        <div class="kpi"><div class="kpi-value">${resumen.ultimaCompra ? U().fecha(resumen.ultimaCompra) : "—"}</div><div class="kpi-label">ÚLTIMA COMPRA</div></div>
      </div>
      <div class="section-title">Compras (${resumen.ventas.length})</div>
      <div class="list">${resumen.ventas.slice(0, 10).map((v) => `<div class="list-item"><div class="item-main"><div class="item-title">${v.folio}</div><div class="item-sub">${U().fechaHora(v.createdAt)}</div></div><div class="item-end">${U().money(v.total)}</div></div>`).join("") || `<div class="text-soft" style="font-size:13px">Sin compras registradas.</div>`}</div>
      <div class="section-title">Apartados (${resumen.apartados.length})</div>
      <div class="list">${resumen.apartados.map((a) => `<div class="list-item"><div class="item-main"><div class="item-title">${a.folio} — ${U().escapeHtml(a.productoNombre)}</div><div class="item-sub">Saldo ${U().money(a.saldo)}</div></div>${global.App.UI.badgeEstado(a.estado)}</div>`).join("") || `<div class="text-soft" style="font-size:13px">Sin apartados registrados.</div>`}</div>
    `;
    container.querySelector("#cli-editar").addEventListener("click", () => abrirForm(container, cliente));
  }

  function abrirForm(refreshEl, cliente) {
    const overlay = global.App.Util.openModal(`
      <div class="modal-header"><h3>${cliente ? "Editar cliente" : "Nuevo cliente"}</h3></div>
      <label>Nombre *</label><input id="c-nombre" value="${U().escapeHtml(cliente?.nombre || "")}">
      <label>Teléfono</label><input id="c-telefono" value="${U().escapeHtml(cliente?.telefono || "")}">
      <label>WhatsApp</label><input id="c-whatsapp" value="${U().escapeHtml(cliente?.whatsapp || "")}">
      <label>Cumpleaños</label><input id="c-cumple" type="date" value="${cliente?.cumpleanos || ""}">
      <label>Notas</label><textarea id="c-notas" rows="2">${U().escapeHtml(cliente?.notas || "")}</textarea>
      <button class="primary block" id="c-guardar" style="margin-top:14px">Guardar</button>
    `, { maxWidth: "420px" });
    overlay.querySelector("#c-guardar").addEventListener("click", async () => {
      const datos = {
        nombre: overlay.querySelector("#c-nombre").value.trim(),
        telefono: overlay.querySelector("#c-telefono").value.trim(),
        whatsapp: overlay.querySelector("#c-whatsapp").value.trim(),
        cumpleanos: overlay.querySelector("#c-cumple").value || null,
        notas: overlay.querySelector("#c-notas").value.trim(),
      };
      if (!datos.nombre) { U().toast("El nombre es obligatorio", "error"); return; }
      if (cliente) await global.App.Customers.editar(cliente.id, datos);
      else await global.App.Customers.crear(datos);
      overlay.remove();
      U().toast("Cliente guardado", "success");
      global.App.UI.go("clientes", {}, { replace: true });
    });
  }

  global.App = global.App || {};
  global.App.UI.registerScreen("clientes", { title: "Clientes", render });
})(window);
