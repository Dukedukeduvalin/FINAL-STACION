/* ==========================================================================
   ui-inventory.js — pantalla INVENTARIO con filtros (Fase 4).
   ========================================================================== */
(function (global) {
  "use strict";
  const U = () => global.App.Util;
  const UI = () => global.App.UI;

  let filtros = { texto: "", categoriaId: "", proveedorId: "", soloAgotados: false, soloBajoStock: false };

  async function render(container) {
    const [vista, categorias, proveedores] = await Promise.all([
      global.App.Inventory.vistaCompleta(),
      global.App.Categorias.listar(false),
      global.App.Suppliers.listar(),
    ]);
    container.innerHTML = `
      <div class="search-bar"><input id="inv-buscar" placeholder="Buscar producto o SKU..." value="${U().escapeHtml(filtros.texto)}"></div>
      <div class="field-row" style="margin-bottom:10px">
        <select id="inv-categoria"><option value="">Todas las categorías</option>${categorias.map((c) => `<option value="${c.id}" ${filtros.categoriaId == c.id ? "selected" : ""}>${U().escapeHtml(c.nombre)}</option>`).join("")}</select>
        <select id="inv-proveedor"><option value="">Todos los proveedores</option>${proveedores.map((p) => `<option value="${p.id}" ${filtros.proveedorId == p.id ? "selected" : ""}>${U().escapeHtml(p.nombre)}</option>`).join("")}</select>
      </div>
      <div class="tabs">
        <button data-chip="agotados" class="${filtros.soloAgotados ? "active" : ""}">Agotados</button>
        <button data-chip="bajo" class="${filtros.soloBajoStock ? "active" : ""}">Stock bajo</button>
        <button data-chip="limpiar">Limpiar filtros</button>
        <button class="ghost" id="inv-exportar" style="margin-left:auto">Exportar CSV</button>
      </div>
      <div class="list" id="inv-list"></div>`;

    container.querySelector("#inv-buscar").addEventListener("input", U().debounce((e) => { filtros.texto = e.target.value; render(container); }, 250));
    container.querySelector("#inv-categoria").addEventListener("change", (e) => { filtros.categoriaId = e.target.value; render(container); });
    container.querySelector("#inv-proveedor").addEventListener("change", (e) => { filtros.proveedorId = e.target.value; render(container); });
    container.querySelectorAll("[data-chip]").forEach((btn) => btn.addEventListener("click", () => {
      if (btn.dataset.chip === "agotados") filtros.soloAgotados = !filtros.soloAgotados;
      else if (btn.dataset.chip === "bajo") filtros.soloBajoStock = !filtros.soloBajoStock;
      else filtros = { texto: "", categoriaId: "", proveedorId: "", soloAgotados: false, soloBajoStock: false };
      render(container);
    }));
    container.querySelector("#inv-exportar").addEventListener("click", async () => {
      const filtradas = aplicarFiltros(vista);
      global.App.Util.downloadFile("bebitos-inventario.csv", global.App.Documents.csvInventario(filtradas), "text/csv");
    });

    const filtradas = aplicarFiltros(vista);
    const listEl = container.querySelector("#inv-list");
    if (filtradas.length === 0) {
      listEl.innerHTML = `<div class="empty-state"><span class="empty-icon">📦</span>Sin resultados con estos filtros.</div>`;
      return;
    }
    filtradas.sort((a, b) => a.disponible - b.disponible).forEach((v) => {
      const row = document.createElement("button");
      row.className = "list-item";
      row.innerHTML = `
        <div class="thumb-fallback">👗</div>
        <div class="item-main">
          <div class="item-title">${U().escapeHtml(v.productoNombre)}</div>
          <div class="item-sub">${U().escapeHtml(v.color)} · Talla ${U().escapeHtml(v.tallaNombre)} · Exist. ${v.existenciaFisica} · Reservado ${v.reservado}</div>
        </div>
        <div class="item-end">
          <div>${v.disponible}</div>
          ${UI().badgeEstado(v.estado)}
        </div>`;
      listEl.appendChild(row);
      if (v.fotoId) UI().fotoThumbUrl(v.fotoId).then((url) => { if (url) row.querySelector(".thumb-fallback").outerHTML = `<img class="thumb" src="${url}">`; });
      row.addEventListener("click", () => verKardex(v));
    });
  }

  function aplicarFiltros(vista) {
    return vista.filter((v) => {
      if (!v.activo) return false;
      if (filtros.texto && !((v.productoNombre || "").toLowerCase().includes(filtros.texto.toLowerCase()) || (v.sku || "").toLowerCase().includes(filtros.texto.toLowerCase()))) return false;
      if (filtros.categoriaId && String(v.categoriaId) !== String(filtros.categoriaId)) return false;
      if (filtros.proveedorId && String(v.proveedorId) !== String(filtros.proveedorId)) return false;
      if (filtros.soloAgotados && v.estado !== "agotado") return false;
      if (filtros.soloBajoStock && v.estado !== "bajo_stock") return false;
      return true;
    });
  }

  async function verKardex(v) {
    const movimientos = await global.App.Inventory.kardex(v.varianteId);
    const overlay = U().openModal(`
      <div class="modal-header"><h3>${U().escapeHtml(v.productoNombre)} — ${U().escapeHtml(v.color)}/${U().escapeHtml(v.tallaNombre)}</h3></div>
      <div class="kpi-row" style="grid-template-columns:repeat(3,1fr)">
        <div class="kpi"><div class="kpi-value">${v.existenciaFisica}</div><div class="kpi-label">EXISTENCIA</div></div>
        <div class="kpi"><div class="kpi-value">${v.reservado}</div><div class="kpi-label">RESERVADO</div></div>
        <div class="kpi"><div class="kpi-value">${v.disponible}</div><div class="kpi-label">DISPONIBLE</div></div>
      </div>
      <div class="section-title">Movimientos</div>
      <div class="table-scroll"><table class="simple-table">
        <tr><th>Fecha</th><th>Tipo</th><th>Cant.</th><th>Saldo</th><th>Motivo</th></tr>
        ${movimientos.map((m) => `<tr><td>${U().fechaHora(m.createdAt)}</td><td>${m.tipo.replace(/_/g, " ")}</td><td>${m.cantidad}</td><td>${m.saldoNuevo}</td><td>${U().escapeHtml(m.motivo || "")}</td></tr>`).join("") || `<tr><td colspan="5">Sin movimientos</td></tr>`}
      </table></div>
    `, { maxWidth: "600px" });
  }

  global.App = global.App || {};
  global.App.UI.registerScreen("inventario", { title: "Inventario", render });
})(window);
