/* ==========================================================================
   ui-reports.js — pantalla REPORTES y dashboard (Fase 10). Sólo DUEÑO.
   ========================================================================== */
(function (global) {
  "use strict";
  const U = () => global.App.Util;

  let tabActual = "ventas";
  let periodo = "hoy";

  function barChartSvg(items, max) {
    if (items.length === 0) return `<div class="text-soft" style="font-size:13px">Sin datos en este periodo.</div>`;
    const alto = 22;
    const filas = items.map((it, i) => {
      const pct = max > 0 ? (it.cantidad / max) * 100 : 0;
      return `
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
          <div style="flex:0 0 110px;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${U().escapeHtml(it.nombre)}</div>
          <div style="flex:1;background:var(--color-surface-alt);border-radius:6px;overflow:hidden;height:${alto}px">
            <div style="width:${pct}%;background:var(--color-primary);height:100%"></div>
          </div>
          <div style="flex:0 0 30px;text-align:right;font-size:12px;font-weight:700">${it.cantidad}</div>
        </div>`;
    }).join("");
    return filas;
  }

  async function render(container) {
    if (!global.App.Auth.esDueno()) {
      container.innerHTML = `<div class="empty-state"><span class="empty-icon">🔒</span>Sólo el Dueño/a puede ver reportes.</div>`;
      return;
    }
    container.innerHTML = `
      <div class="tabs">
        ${["ventas", "productos", "inventario", "apartados", "utilidad"].map((t) => `<button data-tab="${t}" class="${tabActual === t ? "active" : ""}">${t[0].toUpperCase() + t.slice(1)}</button>`).join("")}
      </div>
      <div id="rep-content"></div>`;
    container.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { tabActual = b.dataset.tab; render(container); }));
    const target = container.querySelector("#rep-content");
    if (tabActual === "ventas") await renderVentas(target);
    else if (tabActual === "productos") await renderProductos(target);
    else if (tabActual === "inventario") await renderInventario(target);
    else if (tabActual === "apartados") await renderApartados(target);
    else await renderUtilidad(target);
  }

  function selectorPeriodo(el, onChange) {
    el.innerHTML = `<div class="tabs">${["hoy", "semana", "mes", "anio"].map((p) => `<button data-p="${p}" class="${periodo === p ? "active" : ""}">${p === "anio" ? "Año" : p[0].toUpperCase() + p.slice(1)}</button>`).join("")}</div>`;
    el.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => { periodo = b.dataset.p; onChange(); }));
  }

  async function renderVentas(el) {
    el.innerHTML = `<div id="rep-periodo"></div><div id="rep-body"></div>`;
    selectorPeriodo(el.querySelector("#rep-periodo"), () => renderVentas(el));
    const { desde, hasta } = global.App.Reports.rangoPreset(periodo);
    const data = await global.App.Reports.ventasPorPeriodo(desde, hasta);
    el.querySelector("#rep-body").innerHTML = `
      <div class="kpi-row" style="grid-template-columns:repeat(3,1fr)">
        <div class="kpi"><div class="kpi-value">${U().money(data.totalVentas)}</div><div class="kpi-label">TOTAL VENTAS</div></div>
        <div class="kpi"><div class="kpi-value">${data.numOperaciones}</div><div class="kpi-label">OPERACIONES</div></div>
        <div class="kpi"><div class="kpi-value">${U().money(data.ticketPromedio)}</div><div class="kpi-label">TICKET PROMEDIO</div></div>
      </div>
      <div class="section-title">Ventas del periodo</div>
      <div class="table-scroll"><table class="simple-table">
        <tr><th>Folio</th><th>Fecha</th><th>Total</th></tr>
        ${data.ventas.map((v) => `<tr><td>${v.folio}</td><td>${U().fechaHora(v.createdAt)}</td><td>${U().money(v.total)}</td></tr>`).join("") || `<tr><td colspan="3">Sin ventas</td></tr>`}
      </table></div>
      <button class="ghost" id="rep-csv" style="margin-top:10px">Exportar CSV</button>`;
    el.querySelector("#rep-csv").addEventListener("click", () => U().downloadFile("bebitos-ventas.csv", global.App.Documents.csvVentas(data.ventas), "text/csv"));
  }

  async function renderProductos(el) {
    el.innerHTML = `<div id="rep-periodo"></div><div id="rep-body"></div>`;
    selectorPeriodo(el.querySelector("#rep-periodo"), () => renderProductos(el));
    const { desde, hasta } = global.App.Reports.rangoPreset(periodo);
    const { productos, tallas } = await global.App.Reports.productosMasVendidos(desde, hasta, 8);
    const maxP = Math.max(1, ...productos.map((p) => p.cantidad));
    const maxT = Math.max(1, ...tallas.map((t) => t.cantidad));
    el.querySelector("#rep-body").innerHTML = `
      <div class="section-title">Productos más vendidos</div>${barChartSvg(productos, maxP)}
      <div class="section-title">Tallas más vendidas</div>${barChartSvg(tallas, maxT)}`;
  }

  async function renderInventario(el) {
    const [valor, vista] = await Promise.all([global.App.Reports.inventarioValorizado(), global.App.Inventory.vistaCompleta()]);
    el.innerHTML = `
      <div class="kpi-row" style="grid-template-columns:repeat(2,1fr)">
        <div class="kpi"><div class="kpi-value">${U().money(valor.valorCosto)}</div><div class="kpi-label">VALOR A COSTO</div></div>
        <div class="kpi"><div class="kpi-value">${U().money(valor.valorVenta)}</div><div class="kpi-label">VALOR A PRECIO VENTA</div></div>
        <div class="kpi"><div class="kpi-value">${valor.agotados}</div><div class="kpi-label">AGOTADOS</div></div>
        <div class="kpi"><div class="kpi-value">${valor.bajoStock}</div><div class="kpi-label">STOCK BAJO</div></div>
      </div>
      <button class="ghost" id="rep-inv-csv" style="margin-top:10px">Exportar CSV inventario</button>`;
    el.querySelector("#rep-inv-csv").addEventListener("click", () => U().downloadFile("bebitos-inventario.csv", global.App.Documents.csvInventario(vista), "text/csv"));
  }

  async function renderApartados(el) {
    const r = await global.App.Reports.apartadosResumen();
    el.innerHTML = `
      <div class="kpi-row" style="grid-template-columns:repeat(3,1fr)">
        <div class="kpi"><div class="kpi-value">${r.activos.length}</div><div class="kpi-label">ACTIVOS</div></div>
        <div class="kpi"><div class="kpi-value">${r.vencidos.length}</div><div class="kpi-label">VENCIDOS</div></div>
        <div class="kpi"><div class="kpi-value">${r.liquidados.length}</div><div class="kpi-label">LIQUIDADOS</div></div>
        <div class="kpi"><div class="kpi-value">${U().money(r.saldoPendienteTotal)}</div><div class="kpi-label">SALDO PENDIENTE</div></div>
        <div class="kpi"><div class="kpi-value">${U().money(r.abonosRecibidos)}</div><div class="kpi-label">ABONOS RECIBIDOS</div></div>
        <div class="kpi"><div class="kpi-value">${r.productosReservados}</div><div class="kpi-label">PRODUCTOS RESERVADOS</div></div>
      </div>`;
  }

  async function renderUtilidad(el) {
    el.innerHTML = `<div id="rep-periodo"></div><div id="rep-body"></div>`;
    selectorPeriodo(el.querySelector("#rep-periodo"), () => renderUtilidad(el));
    const { desde, hasta } = global.App.Reports.rangoPreset(periodo);
    const r = await global.App.Reports.utilidadEstimada(desde, hasta);
    el.querySelector("#rep-body").innerHTML = `
      <div class="kpi-row" style="grid-template-columns:repeat(3,1fr)">
        <div class="kpi"><div class="kpi-value">${U().money(r.totalVentas)}</div><div class="kpi-label">VENTAS</div></div>
        <div class="kpi"><div class="kpi-value">${U().money(r.costoTotal)}</div><div class="kpi-label">COSTO VENDIDO</div></div>
        <div class="kpi"><div class="kpi-value">${U().money(r.resultadoEstimado)}</div><div class="kpi-label">RESULTADO ESTIMADO</div></div>
      </div>
      <p class="text-soft" style="font-size:12px">Este cálculo es una estimación con el costo actual registrado por producto. No sustituye contabilidad fiscal oficial.</p>`;
  }

  global.App = global.App || {};
  global.App.UI.registerScreen("reportes", { title: "Reportes", render });
})(window);
