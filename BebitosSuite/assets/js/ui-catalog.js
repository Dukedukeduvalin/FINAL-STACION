/* ==========================================================================
   ui-catalog.js — pantalla PRODUCTOS (+ tabs Categorías / Tallas). Fase 3.
   ========================================================================== */
(function (global) {
  "use strict";
  const U = () => global.App.Util;
  const UI = () => global.App.UI;
  const Auth = () => global.App.Auth;

  let tabActual = "productos";

  async function render(container) {
    container.innerHTML = `
      <div class="tabs">
        <button data-tab="productos" class="${tabActual === "productos" ? "active" : ""}">Productos</button>
        <button data-tab="categorias" class="${tabActual === "categorias" ? "active" : ""}">Categorías</button>
        <button data-tab="tallas" class="${tabActual === "tallas" ? "active" : ""}">Tallas</button>
      </div>
      <div id="cat-tab-content"></div>`;
    container.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { tabActual = b.dataset.tab; render(container); }));
    const target = container.querySelector("#cat-tab-content");
    if (tabActual === "productos") await renderProductos(target);
    else if (tabActual === "categorias") await renderCategorias(target);
    else await renderTallas(target);
  }

  // ------------------------------------------------------------- Productos
  async function renderProductos(el, texto) {
    const esDueno = Auth().esDueno();
    const productos = await global.App.Productos.listar({ texto });
    el.innerHTML = `
      <div class="search-bar">
        <input id="prod-buscar" placeholder="Buscar por nombre, modelo o SKU..." value="${U().escapeHtml(texto || "")}">
        ${esDueno ? `<button class="primary" id="prod-nuevo">+ Nuevo</button>` : ""}
      </div>
      <div class="list" id="prod-list"></div>`;
    el.querySelector("#prod-buscar").addEventListener("input", U().debounce((e) => renderProductos(el, e.target.value), 250));
    if (esDueno) el.querySelector("#prod-nuevo").addEventListener("click", () => abrirFormProducto(el, null));

    const listEl = el.querySelector("#prod-list");
    if (productos.length === 0) {
      listEl.innerHTML = `<div class="empty-state"><span class="empty-icon">👗</span>Sin productos todavía.</div>`;
      return;
    }
    for (const p of productos) {
      const row = document.createElement("button");
      row.className = "list-item";
      row.innerHTML = `
        <div class="thumb-fallback">👗</div>
        <div class="item-main">
          <div class="item-title">${U().escapeHtml(p.nombre)} ${p.activo === false ? '<span class="badge muted">INACTIVO</span>' : ""}</div>
          <div class="item-sub">${U().escapeHtml(p.sku || "")} ${p.modelo ? "· " + U().escapeHtml(p.modelo) : ""}</div>
        </div>
        <div class="item-end">${U().money(p.precioVenta)}</div>`;
      listEl.appendChild(row);
      if (p.fotoId) UI().fotoThumbUrl(p.fotoId).then((url) => { if (url) row.querySelector(".thumb-fallback").outerHTML = `<img class="thumb" src="${url}">`; });
      row.addEventListener("click", () => abrirFormProducto(el, p));
    }
  }

  async function abrirFormProducto(refreshEl, producto) {
    const esDueno = Auth().esDueno();
    const categorias = await global.App.Categorias.listar(true);
    const proveedores = await global.App.Suppliers.listar();
    const esNuevo = !producto;
    const overlay = U().openModal(`
      <div class="modal-header"><h3>${esNuevo ? "Nuevo producto" : "Editar producto"}</h3></div>
      <div id="prod-foto-preview" style="text-align:center;margin-bottom:10px">
        <div class="thumb-fallback" style="width:80px;height:80px;margin:0 auto;font-size:30px;border-radius:16px">👗</div>
      </div>
      <label>Fotografía</label>
      <input type="file" id="f-foto" accept="image/*" capture="environment">
      <div class="form-grid">
        <div><label>SKU *</label><input id="f-sku" value="${U().escapeHtml(producto?.sku || "")}" ${!esDueno ? "disabled" : ""}></div>
        <div><label>Nombre *</label><input id="f-nombre" value="${U().escapeHtml(producto?.nombre || "")}" ${!esDueno ? "disabled" : ""}></div>
        <div><label>Modelo</label><input id="f-modelo" value="${U().escapeHtml(producto?.modelo || "")}" ${!esDueno ? "disabled" : ""}></div>
        <div><label>Marca</label><input id="f-marca" value="${U().escapeHtml(producto?.marca || "")}" ${!esDueno ? "disabled" : ""}></div>
        <div><label>Categoría</label>
          <select id="f-categoria" ${!esDueno ? "disabled" : ""}>
            <option value="">Sin categoría</option>
            ${categorias.map((c) => `<option value="${c.id}" ${producto?.categoriaId === c.id ? "selected" : ""}>${U().escapeHtml(c.nombre)}</option>`).join("")}
          </select>
        </div>
        <div><label>Proveedor</label>
          <select id="f-proveedor" ${!esDueno ? "disabled" : ""}>
            <option value="">Sin proveedor</option>
            ${proveedores.map((p) => `<option value="${p.id}" ${producto?.proveedorId === p.id ? "selected" : ""}>${U().escapeHtml(p.nombre)}</option>`).join("")}
          </select>
        </div>
        ${esDueno ? `<div><label>Costo</label><input id="f-costo" type="number" step="0.01" value="${producto?.costo ?? ""}"></div>` : ""}
        <div><label>Precio venta *</label><input id="f-precio" type="number" step="0.01" value="${producto?.precioVenta ?? ""}" ${!esDueno ? "disabled" : ""}></div>
        <div><label>Precio promocional</label><input id="f-promo" type="number" step="0.01" value="${producto?.precioPromocional ?? ""}" ${!esDueno ? "disabled" : ""}></div>
        <div><label>Stock mínimo</label><input id="f-stockmin" type="number" value="${producto?.stockMinimo ?? 0}" ${!esDueno ? "disabled" : ""}></div>
      </div>
      <label>Descripción</label><textarea id="f-desc" rows="2" ${!esDueno ? "disabled" : ""}>${U().escapeHtml(producto?.descripcion || "")}</textarea>
      <label>Notas</label><textarea id="f-notas" rows="2" ${!esDueno ? "disabled" : ""}>${U().escapeHtml(producto?.notas || "")}</textarea>
      <div id="prod-variantes-section"></div>
      <div class="actions-row">
        ${esDueno ? `<button class="ghost" id="btn-desactivar">${producto?.activo === false ? "Reactivar" : "Desactivar"}</button>` : ""}
        ${esDueno ? `<button class="primary block" id="btn-guardar">Guardar</button>` : `<button class="ghost block" id="btn-cerrar">Cerrar</button>`}
      </div>
    `, { maxWidth: "560px" });

    if (producto?.fotoId) UI().fotoThumbUrl(producto.fotoId).then((url) => {
      if (url) overlay.querySelector("#prod-foto-preview").innerHTML = `<img src="${url}" style="width:80px;height:80px;border-radius:16px;object-fit:cover">`;
    });
    if (!esDueno) overlay.querySelector("#btn-cerrar").addEventListener("click", () => overlay.remove());

    let archivoFoto = null;
    if (esDueno) {
      overlay.querySelector("#f-foto").addEventListener("change", (e) => { archivoFoto = e.target.files[0] || null; });
      overlay.querySelector("#btn-guardar").addEventListener("click", async () => {
        const datos = {
          sku: overlay.querySelector("#f-sku").value.trim(),
          nombre: overlay.querySelector("#f-nombre").value.trim(),
          modelo: overlay.querySelector("#f-modelo").value.trim(),
          marca: overlay.querySelector("#f-marca").value.trim(),
          categoriaId: Number(overlay.querySelector("#f-categoria").value) || null,
          proveedorId: Number(overlay.querySelector("#f-proveedor").value) || null,
          costo: overlay.querySelector("#f-costo")?.value,
          precioVenta: overlay.querySelector("#f-precio").value,
          precioPromocional: overlay.querySelector("#f-promo").value || null,
          stockMinimo: overlay.querySelector("#f-stockmin").value,
          descripcion: overlay.querySelector("#f-desc").value.trim(),
          notas: overlay.querySelector("#f-notas").value.trim(),
        };
        if (!datos.sku || !datos.nombre || !datos.precioVenta) { U().toast("SKU, nombre y precio son obligatorios", "error"); return; }
        try {
          if (esNuevo) {
            const id = await global.App.Productos.crear(datos, archivoFoto);
            U().toast("Producto creado", "success");
            overlay.remove();
            const nuevo = await global.App.Productos.obtener(id);
            abrirFormProducto(refreshEl, nuevo);
          } else {
            await global.App.Productos.editar(producto.id, datos, archivoFoto);
            U().toast("Producto actualizado", "success");
            overlay.remove();
            renderProductos(refreshEl);
          }
        } catch (err) { U().toast(err.message, "error"); }
      });
      if (!esNuevo) {
        overlay.querySelector("#btn-desactivar").addEventListener("click", async () => {
          const ok = await U().confirmDialog({ title: producto.activo === false ? "Reactivar" : "Desactivar producto", message: "Esta acción no borra el historial de ventas ni el kardex.", danger: producto.activo !== false });
          if (!ok) return;
          if (producto.activo === false) await global.App.Productos.activar(producto.id);
          else await global.App.Productos.desactivar(producto.id);
          overlay.remove();
          renderProductos(refreshEl);
        });
      }
    }

    if (!esNuevo) renderVariantesSection(overlay.querySelector("#prod-variantes-section"), producto);
  }

  async function renderVariantesSection(el, producto) {
    const esDueno = Auth().esDueno();
    const { variantes } = await global.App.Variantes.detalleCompleto(producto.id);
    el.innerHTML = `
      <div class="section-title">Variantes (color / talla)</div>
      <div class="list">
        ${variantes.map((v) => `
          <div class="list-item">
            <div class="item-main">
              <div class="item-title">${U().escapeHtml(v.color)} · Talla ${U().escapeHtml(v.tallaNombre)}</div>
              <div class="item-sub">Existencia ${v.existenciaFisica} · Reservado ${v.reservado} · Disponible <b>${v.disponible}</b></div>
            </div>
            ${esDueno ? `<button class="ghost icon-btn" data-ajustar="${v.id}">±</button>` : ""}
          </div>`).join("") || `<div class="text-soft" style="font-size:13px">Sin variantes. Agrega la primera abajo.</div>`}
      </div>
      ${esDueno ? `
        <div class="section-title">Agregar variante</div>
        <div class="field-row">
          <input id="nv-color" placeholder="Color">
          <select id="nv-talla"></select>
          <button class="secondary" id="nv-agregar" style="flex:0 0 auto">Agregar</button>
        </div>` : ""}
    `;
    if (esDueno) {
      const tallas = await global.App.Tallas.listar(true);
      el.querySelector("#nv-talla").innerHTML = tallas.map((t) => `<option value="${t.id}">${U().escapeHtml(t.nombre)}</option>`).join("");
      el.querySelectorAll("[data-ajustar]").forEach((btn) => btn.addEventListener("click", () => abrirAjusteStock(el, producto, Number(btn.dataset.ajustar))));
      el.querySelector("#nv-agregar").addEventListener("click", async () => {
        const color = el.querySelector("#nv-color").value.trim() || "Único";
        const tallaId = Number(el.querySelector("#nv-talla").value);
        try {
          await global.App.Variantes.crear({ productoId: producto.id, color, tallaId });
          U().toast("Variante agregada", "success");
          renderVariantesSection(el, producto);
        } catch (err) { U().toast(err.message, "error"); }
      });
    }
  }

  function abrirAjusteStock(refreshEl, producto, varianteId) {
    const overlay = U().openModal(`
      <div class="modal-header"><h3>Ajuste de inventario</h3></div>
      <label>Tipo</label>
      <select id="aj-tipo"><option value="positivo">Entrada / ajuste positivo</option><option value="negativo">Salida / ajuste negativo</option></select>
      <label>Cantidad</label><input id="aj-cantidad" type="number" min="1" value="1">
      <label>Motivo (obligatorio)</label><input id="aj-motivo" placeholder="Ej. conteo físico, merma, error de captura">
      <button class="primary block" id="aj-guardar" style="margin-top:14px">Aplicar ajuste</button>
    `, { maxWidth: "380px" });
    overlay.querySelector("#aj-guardar").addEventListener("click", async () => {
      const positivo = overlay.querySelector("#aj-tipo").value === "positivo";
      const cantidad = Number(overlay.querySelector("#aj-cantidad").value);
      const motivo = overlay.querySelector("#aj-motivo").value.trim();
      if (!cantidad || cantidad <= 0) { U().toast("Cantidad inválida", "error"); return; }
      if (!motivo) { U().toast("El motivo es obligatorio", "error"); return; }
      try {
        await global.App.Inventory.ajusteManual(varianteId, cantidad, positivo, { motivo, usuarioId: Auth().usuarioActual().id });
        U().toast("Ajuste aplicado", "success");
        overlay.remove();
        const modalVariantes = document.getElementById("prod-variantes-section");
        if (modalVariantes) renderVariantesSection(modalVariantes, producto);
      } catch (err) { U().toast(err.message, "error"); }
    });
  }

  // ------------------------------------------------------------ Categorías
  async function renderCategorias(el) {
    const esDueno = Auth().esDueno();
    const categorias = await global.App.Categorias.listar(false);
    el.innerHTML = `
      ${esDueno ? `<div class="field-row"><input id="cat-nueva" placeholder="Nueva categoría"><button class="primary" id="cat-agregar" style="flex:0 0 auto">Agregar</button></div>` : ""}
      <div class="list" style="margin-top:12px">
        ${categorias.map((c) => `
          <div class="list-item">
            <div class="item-main"><div class="item-title">${U().escapeHtml(c.nombre)}</div></div>
            ${c.activa === false ? '<span class="badge muted">INACTIVA</span>' : ""}
            ${esDueno ? `<button class="ghost icon-btn" data-toggle="${c.id}" data-activa="${c.activa !== false}">${c.activa === false ? "Activar" : "Desactivar"}</button>` : ""}
          </div>`).join("")}
      </div>`;
    if (esDueno) {
      el.querySelector("#cat-agregar").addEventListener("click", async () => {
        const nombre = el.querySelector("#cat-nueva").value.trim();
        if (!nombre) return;
        await global.App.Categorias.crear({ nombre });
        renderCategorias(el);
      });
      el.querySelectorAll("[data-toggle]").forEach((btn) => btn.addEventListener("click", async () => {
        await global.App.Categorias.setActiva(Number(btn.dataset.toggle), btn.dataset.activa !== "true");
        renderCategorias(el);
      }));
    }
  }

  // ---------------------------------------------------------------- Tallas
  async function renderTallas(el) {
    const esDueno = Auth().esDueno();
    const tallas = await global.App.Tallas.listar(false);
    el.innerHTML = `
      ${esDueno ? `<div class="field-row"><input id="talla-nueva" placeholder="Nueva talla"><button class="primary" id="talla-agregar" style="flex:0 0 auto">Agregar</button></div>` : ""}
      <div class="list" style="margin-top:12px">
        ${tallas.map((t) => `
          <div class="list-item">
            <div class="item-main"><div class="item-title">Talla ${U().escapeHtml(t.nombre)}</div></div>
            ${t.activa === false ? '<span class="badge muted">INACTIVA</span>' : ""}
            ${esDueno ? `<button class="ghost icon-btn" data-toggle="${t.id}" data-activa="${t.activa !== false}">${t.activa === false ? "Activar" : "Desactivar"}</button>` : ""}
          </div>`).join("")}
      </div>`;
    if (esDueno) {
      el.querySelector("#talla-agregar").addEventListener("click", async () => {
        const nombre = el.querySelector("#talla-nueva").value.trim();
        if (!nombre) return;
        await global.App.Tallas.crear(nombre);
        renderTallas(el);
      });
      el.querySelectorAll("[data-toggle]").forEach((btn) => btn.addEventListener("click", async () => {
        await global.App.Tallas.setActiva(Number(btn.dataset.toggle), btn.dataset.activa !== "true");
        renderTallas(el);
      }));
    }
  }

  global.App = global.App || {};
  global.App.UI.registerScreen("productos", { title: "Productos", render });
})(window);
