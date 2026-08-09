/* ==========================================================================
   ui-purchasing.js — pantalla COMPRAS (+ Proveedores, Reposición). Fase 8.
   ========================================================================== */
(function (global) {
  "use strict";
  const U = () => global.App.Util;

  let tabActual = "compras";
  let lineasCompra = [];

  async function render(container) {
    container.innerHTML = `
      <div class="tabs">
        <button data-tab="compras" class="${tabActual === "compras" ? "active" : ""}">Compras</button>
        <button data-tab="proveedores" class="${tabActual === "proveedores" ? "active" : ""}">Proveedores</button>
        <button data-tab="reposicion" class="${tabActual === "reposicion" ? "active" : ""}">Reposición</button>
      </div>
      <div id="compras-tab"></div>`;
    container.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { tabActual = b.dataset.tab; render(container); }));
    const target = container.querySelector("#compras-tab");
    if (tabActual === "compras") await renderCompras(target);
    else if (tabActual === "proveedores") await renderProveedores(target);
    else await renderReposicion(target);
  }

  async function renderCompras(el) {
    const compras = await global.App.Purchasing.listarCompras();
    const proveedores = await global.App.Suppliers.listar();
    const proveedoresPorId = new Map(proveedores.map((p) => [p.id, p]));
    el.innerHTML = `
      <button class="primary block" id="compra-nueva" style="margin-bottom:10px">+ Registrar compra</button>
      <div class="list">
        ${compras.map((c) => `
          <div class="list-item">
            <div class="item-main"><div class="item-title">${c.folio}</div><div class="item-sub">${U().fechaHora(c.createdAt)} · ${U().escapeHtml(proveedoresPorId.get(c.proveedorId)?.nombre || "Sin proveedor")}</div></div>
            <div class="item-end">${U().money(c.total)}</div>
          </div>`).join("") || `<div class="empty-state"><span class="empty-icon">🚚</span>Sin compras registradas.</div>`}
      </div>`;
    el.querySelector("#compra-nueva").addEventListener("click", () => abrirFormCompra(el, proveedores));
  }

  function abrirFormCompra(refreshEl, proveedores) {
    lineasCompra = [];
    const overlay = U().openModal(`
      <div class="modal-header"><h3>Registrar compra</h3></div>
      <label>Proveedor</label>
      <select id="c-proveedor"><option value="">Sin proveedor</option>${proveedores.map((p) => `<option value="${p.id}">${U().escapeHtml(p.nombre)}</option>`).join("")}</select>
      <label>Buscar producto para agregar</label>
      <input id="c-prod-buscar" placeholder="Nombre, modelo o SKU...">
      <div id="c-prod-resultados" class="list" style="max-height:140px;overflow-y:auto"></div>
      <div id="c-variantes"></div>
      <div class="section-title">Partidas</div>
      <div id="c-lineas" class="list"></div>
      <div class="cart-total-row grand"><span>TOTAL</span><span id="c-total">${U().money(0)}</span></div>
      <label>Notas</label><textarea id="c-notas" rows="2"></textarea>
      <button class="primary block" id="c-guardar" style="margin-top:14px">Guardar compra</button>
    `, { maxWidth: "520px" });

    let productoSel = null;
    overlay.querySelector("#c-prod-buscar").addEventListener("input", U().debounce(async (e) => {
      const catalogo = e.target.value ? await global.App.POS.catalogoVisual(e.target.value) : [];
      overlay.querySelector("#c-prod-resultados").innerHTML = catalogo.slice(0, 6).map((it) => `<button class="list-item" data-pid="${it.producto.id}"><div class="item-main"><div class="item-title">${U().escapeHtml(it.producto.nombre)}</div></div></button>`).join("");
      overlay.querySelectorAll("[data-pid]").forEach((b) => b.addEventListener("click", () => {
        productoSel = catalogo.find((it) => it.producto.id === Number(b.dataset.pid));
        overlay.querySelector("#c-variantes").innerHTML = `
          <div class="variant-picker-grid">${productoSel.variantes.map((v) => `<button type="button" class="variant-chip" data-vid="${v.id}">${U().escapeHtml(v.color)} T.${U().escapeHtml(v.tallaNombre)}</button>`).join("")}</div>
          <div class="field-row" style="margin-top:8px">
            <input id="c-cantidad" type="number" min="1" value="1" placeholder="Cantidad">
            <input id="c-costo" type="number" step="0.01" value="${productoSel.producto.costo || ""}" placeholder="Costo unitario">
            <button class="secondary" id="c-agregar-linea" style="flex:0 0 auto">Agregar</button>
          </div>`;
        let varianteSel = null;
        overlay.querySelectorAll("[data-vid]").forEach((chip) => chip.addEventListener("click", () => {
          varianteSel = productoSel.variantes.find((v) => v.id === Number(chip.dataset.vid));
          overlay.querySelectorAll("[data-vid]").forEach((c) => c.classList.remove("selected"));
          chip.classList.add("selected");
        }));
        overlay.querySelector("#c-agregar-linea").addEventListener("click", () => {
          if (!varianteSel) { U().toast("Selecciona color y talla", "error"); return; }
          lineasCompra.push({
            varianteId: varianteSel.id, productoNombre: productoSel.producto.nombre,
            color: varianteSel.color, tallaNombre: varianteSel.tallaNombre,
            cantidad: Number(overlay.querySelector("#c-cantidad").value) || 1,
            costoUnitario: Number(overlay.querySelector("#c-costo").value) || 0,
          });
          pintarLineas(overlay);
          overlay.querySelector("#c-prod-resultados").innerHTML = "";
          overlay.querySelector("#c-prod-buscar").value = "";
          overlay.querySelector("#c-variantes").innerHTML = "";
        });
      }));
    }, 200));

    overlay.querySelector("#c-guardar").addEventListener("click", async () => {
      if (lineasCompra.length === 0) { U().toast("Agrega al menos una partida", "error"); return; }
      try {
        const res = await global.App.Purchasing.registrarCompra({
          proveedorId: Number(overlay.querySelector("#c-proveedor").value) || null,
          items: lineasCompra, notas: overlay.querySelector("#c-notas").value.trim(),
          usuarioId: global.App.Auth.usuarioActual().id,
        });
        overlay.remove();
        U().toast(`Compra ${res.folio} registrada`, "success");
        global.App.UI.go("compras", {}, { replace: true });
      } catch (err) { U().toast(err.message, "error"); }
    });
  }

  function pintarLineas(overlay) {
    const el = overlay.querySelector("#c-lineas");
    el.innerHTML = lineasCompra.map((l, i) => `
      <div class="list-item">
        <div class="item-main"><div class="item-title">${U().escapeHtml(l.productoNombre)}</div><div class="item-sub">${U().escapeHtml(l.color)}/${U().escapeHtml(l.tallaNombre)} · ${l.cantidad} x ${U().money(l.costoUnitario)}</div></div>
        <div class="item-end">${U().money(l.cantidad * l.costoUnitario)}</div>
        <button class="ghost icon-btn" data-quitar="${i}">✕</button>
      </div>`).join("");
    el.querySelectorAll("[data-quitar]").forEach((b) => b.addEventListener("click", () => { lineasCompra.splice(Number(b.dataset.quitar), 1); pintarLineas(overlay); }));
    overlay.querySelector("#c-total").textContent = U().money(lineasCompra.reduce((s, l) => s + l.cantidad * l.costoUnitario, 0));
  }

  async function renderProveedores(el) {
    const proveedores = await global.App.Suppliers.listar();
    el.innerHTML = `
      <button class="primary block" id="prov-nuevo" style="margin-bottom:10px">+ Nuevo proveedor</button>
      <div class="list">${proveedores.map((p) => `
        <button class="list-item" data-id="${p.id}">
          <div class="item-main"><div class="item-title">${U().escapeHtml(p.nombre)}</div><div class="item-sub">${U().escapeHtml(p.telefono || "")}</div></div>
        </button>`).join("") || `<div class="empty-state"><span class="empty-icon">🚚</span>Sin proveedores.</div>`}</div>`;
    el.querySelector("#prov-nuevo").addEventListener("click", () => abrirFormProveedor(el));
    el.querySelectorAll("[data-id]").forEach((b) => b.addEventListener("click", async () => {
      const proveedor = proveedores.find((p) => p.id === Number(b.dataset.id));
      abrirFormProveedor(el, proveedor);
    }));
  }

  function abrirFormProveedor(refreshEl, proveedor) {
    const overlay = U().openModal(`
      <div class="modal-header"><h3>${proveedor ? "Editar proveedor" : "Nuevo proveedor"}</h3></div>
      <label>Nombre *</label><input id="p-nombre" value="${U().escapeHtml(proveedor?.nombre || "")}">
      <label>Contacto</label><input id="p-contacto" value="${U().escapeHtml(proveedor?.contacto || "")}">
      <label>Teléfono</label><input id="p-telefono" value="${U().escapeHtml(proveedor?.telefono || "")}">
      <label>WhatsApp</label><input id="p-whatsapp" value="${U().escapeHtml(proveedor?.whatsapp || "")}">
      <label>Dirección</label><input id="p-direccion" value="${U().escapeHtml(proveedor?.direccion || "")}">
      <label>Notas</label><textarea id="p-notas" rows="2">${U().escapeHtml(proveedor?.notas || "")}</textarea>
      <button class="primary block" id="p-guardar" style="margin-top:14px">Guardar</button>
    `, { maxWidth: "420px" });
    overlay.querySelector("#p-guardar").addEventListener("click", async () => {
      const datos = {
        nombre: overlay.querySelector("#p-nombre").value.trim(),
        contacto: overlay.querySelector("#p-contacto").value.trim(),
        telefono: overlay.querySelector("#p-telefono").value.trim(),
        whatsapp: overlay.querySelector("#p-whatsapp").value.trim(),
        direccion: overlay.querySelector("#p-direccion").value.trim(),
        notas: overlay.querySelector("#p-notas").value.trim(),
      };
      if (!datos.nombre) { U().toast("El nombre es obligatorio", "error"); return; }
      if (proveedor) await global.App.Suppliers.editar(proveedor.id, datos);
      else await global.App.Suppliers.crear(datos);
      overlay.remove();
      U().toast("Proveedor guardado", "success");
      global.App.UI.go("compras", {}, { replace: true });
    });
  }

  async function renderReposicion(el) {
    const grupos = await global.App.Purchasing.listaDeCompraPorProveedor();
    el.innerHTML = `
      <div class="actions-row">
        <button class="ghost" id="rep-imprimir">Imprimir lista</button>
        <button class="ghost" id="rep-csv">Exportar CSV</button>
      </div>
      ${grupos.map((g) => `
        <div class="section-title">${U().escapeHtml(g.proveedorNombre)}</div>
        <div class="list">${g.items.map((it) => `
          <div class="list-item">
            <div class="item-main"><div class="item-title">${U().escapeHtml(it.productoNombre)}</div><div class="item-sub">${U().escapeHtml(it.color)}/${U().escapeHtml(it.tallaNombre)} · disponible ${it.disponible}</div></div>
            <div class="item-end">Comprar ${it.cantidadSugerida}</div>
          </div>`).join("")}</div>`).join("") || `<div class="empty-state"><span class="empty-icon">✅</span>Sin faltantes por ahora.</div>`}`;
    el.querySelector("#rep-imprimir")?.addEventListener("click", async () => {
      const cfg = await global.App.Settings.obtener();
      global.App.Documents.listaCompra(grupos, cfg);
    });
    el.querySelector("#rep-csv")?.addEventListener("click", () => {
      const filas = [];
      grupos.forEach((g) => g.items.forEach((it) => filas.push({ ...it, proveedorNombre: g.proveedorNombre })));
      const csv = U().toCSV(filas.map((f) => [f.proveedorNombre, f.productoNombre, f.color, f.tallaNombre, f.disponible, f.cantidadSugerida]), ["Proveedor", "Producto", "Color", "Talla", "Disponible", "Comprar"]);
      U().downloadFile("bebitos-lista-compra.csv", csv, "text/csv");
    });
  }

  global.App = global.App || {};
  global.App.UI.registerScreen("compras", { title: "Compras", render });
})(window);
