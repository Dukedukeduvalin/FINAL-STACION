/* ==========================================================================
   ui-pos.js — pantalla NUEVA VENTA (POS táctil). Fase 5.
   Flujo: tocar/buscar producto -> talla -> agregar -> cobrar.
   ========================================================================== */
(function (global) {
  "use strict";
  const U = () => global.App.Util;
  const UI = () => global.App.UI;
  const Auth = () => global.App.Auth;

  let carrito = []; // { varianteId, productoNombre, modelo, color, tallaNombre, cantidad, precioUnitario, descuentoImporte, disponibleMax }
  let descuentoGlobal = 0;
  let clienteSeleccionado = null;
  let textoBusqueda = "";

  async function render(container) {
    container.innerHTML = `
      <div class="pos-layout">
        <div class="pos-catalog">
          <div class="search-bar"><input id="pos-buscar" placeholder="Buscar producto, modelo o SKU..." value="${U().escapeHtml(textoBusqueda)}"></div>
          <div class="product-grid" id="pos-grid"></div>
        </div>
        <div class="pos-cart card">
          <div class="flex-between"><b>Carrito</b><button class="ghost icon-btn" id="pos-vaciar" title="Vaciar carrito">🗑</button></div>
          <div id="pos-cliente" style="margin:10px 0"></div>
          <div id="pos-lines"></div>
          <div id="pos-totales"></div>
          <button class="primary block" id="pos-cobrar" style="margin-top:12px">COBRAR</button>
        </div>
      </div>`;

    container.querySelector("#pos-buscar").addEventListener("input", U().debounce((e) => { textoBusqueda = e.target.value; renderGrid(container); }, 200));
    container.querySelector("#pos-vaciar").addEventListener("click", async () => {
      if (carrito.length === 0) return;
      const ok = await U().confirmDialog({ title: "Vaciar carrito", message: "¿Quitar todos los productos del carrito?" });
      if (ok) { carrito = []; renderCart(container); }
    });
    container.querySelector("#pos-cobrar").addEventListener("click", () => abrirCobro(container));

    renderClienteSelector(container);
    await renderGrid(container);
    renderCart(container);
  }

  async function renderGrid(container) {
    const grid = container.querySelector("#pos-grid");
    const catalogo = await global.App.POS.catalogoVisual(textoBusqueda);
    if (catalogo.length === 0) {
      grid.innerHTML = `<div class="empty-state"><span class="empty-icon">🔍</span>Sin productos.</div>`;
      return;
    }
    grid.innerHTML = "";
    catalogo.forEach((item) => {
      const card = document.createElement("button");
      card.className = "product-card";
      card.innerHTML = `
        <div class="prod-photo">👗</div>
        <div class="prod-info">
          <div class="prod-name">${U().escapeHtml(item.producto.nombre)}</div>
          <div class="prod-price">${U().money(item.producto.precioPromocional || item.producto.precioVenta)}</div>
          <div class="prod-stock">${item.totalDisponible} disponibles</div>
        </div>`;
      grid.appendChild(card);
      if (item.producto.fotoId) UI().fotoThumbUrl(item.producto.fotoId).then((url) => { if (url) card.querySelector(".prod-photo").outerHTML = `<img class="prod-photo" src="${url}">`; });
      card.addEventListener("click", () => abrirSelectorVariante(container, item));
    });
  }

  function abrirSelectorVariante(container, item) {
    const { producto, variantes } = item;
    const overlay = U().openModal(`
      <div class="modal-header"><h3>${U().escapeHtml(producto.nombre)}</h3></div>
      <p class="text-soft" style="margin-top:-6px">${U().money(producto.precioPromocional || producto.precioVenta)}</p>
      <div class="variant-picker-grid" id="vp-grid"></div>
      <div class="field-row" style="margin-top:14px;align-items:center">
        <label class="mb-0" style="margin:0">Cantidad</label>
        <div class="qty-stepper"><button id="vp-menos">-</button><span id="vp-qty">1</span><button id="vp-mas">+</button></div>
        <button class="primary" id="vp-agregar" style="flex:0 0 auto">Agregar</button>
      </div>
    `, { maxWidth: "420px" });

    let seleccionada = null;
    let cantidad = 1;
    const grid = overlay.querySelector("#vp-grid");
    variantes.forEach((v) => {
      const chip = document.createElement("button");
      chip.className = "variant-chip" + (v.disponible <= 0 ? " disabled" : "");
      chip.innerHTML = `${U().escapeHtml(v.color)} T.${U().escapeHtml(v.tallaNombre)}<span class="vc-stock">${v.disponible} disp.</span>`;
      chip.addEventListener("click", () => {
        if (v.disponible <= 0) { U().toast("Sin disponible en esta variante", "error"); return; }
        seleccionada = v;
        cantidad = 1;
        overlay.querySelector("#vp-qty").textContent = "1";
        grid.querySelectorAll(".variant-chip").forEach((c) => c.classList.remove("selected"));
        chip.classList.add("selected");
      });
      grid.appendChild(chip);
    });
    overlay.querySelector("#vp-menos").addEventListener("click", () => { cantidad = Math.max(1, cantidad - 1); overlay.querySelector("#vp-qty").textContent = cantidad; });
    overlay.querySelector("#vp-mas").addEventListener("click", () => {
      if (seleccionada && cantidad >= seleccionada.disponible) { U().toast("No hay más disponible", "error"); return; }
      cantidad++; overlay.querySelector("#vp-qty").textContent = cantidad;
    });
    overlay.querySelector("#vp-agregar").addEventListener("click", () => {
      if (!seleccionada) { U().toast("Selecciona color y talla", "error"); return; }
      agregarAlCarrito(producto, seleccionada, cantidad);
      overlay.remove();
      renderCart(container);
    });
  }

  function agregarAlCarrito(producto, variante, cantidad) {
    const precio = producto.precioPromocional || producto.precioVenta;
    const existente = carrito.find((l) => l.varianteId === variante.id);
    if (existente) {
      existente.cantidad = Math.min(existente.cantidad + cantidad, variante.disponible);
    } else {
      carrito.push({
        varianteId: variante.id, productoNombre: producto.nombre, modelo: producto.modelo,
        color: variante.color, tallaNombre: variante.tallaNombre,
        cantidad, precioUnitario: precio, descuentoImporte: 0, disponibleMax: variante.disponible,
      });
    }
    U().toast("Producto agregado", "success");
  }

  function renderClienteSelector(container) {
    const el = container.querySelector("#pos-cliente");
    el.innerHTML = `
      <div class="field-row">
        <input id="pos-cliente-input" placeholder="Cliente (opcional)" value="${clienteSeleccionado ? U().escapeHtml(clienteSeleccionado.nombre) : ""}">
        ${clienteSeleccionado ? `<button class="ghost icon-btn" id="pos-cliente-quitar">✕</button>` : ""}
      </div>
      <div id="pos-cliente-resultados" class="list" style="max-height:140px;overflow-y:auto"></div>`;
    if (clienteSeleccionado) {
      el.querySelector("#pos-cliente-quitar").addEventListener("click", () => { clienteSeleccionado = null; renderClienteSelector(container); });
      return;
    }
    const input = el.querySelector("#pos-cliente-input");
    input.addEventListener("input", U().debounce(async () => {
      const texto = input.value.trim();
      const resultados = texto ? await global.App.Customers.listar(texto) : [];
      el.querySelector("#pos-cliente-resultados").innerHTML = resultados.slice(0, 5).map((c) => `<button class="list-item" data-cid="${c.id}"><div class="item-main"><div class="item-title">${U().escapeHtml(c.nombre)}</div><div class="item-sub">${U().escapeHtml(c.telefono || "")}</div></div></button>`).join("");
      el.querySelectorAll("[data-cid]").forEach((b) => b.addEventListener("click", () => {
        clienteSeleccionado = resultados.find((c) => c.id === Number(b.dataset.cid));
        renderClienteSelector(container);
      }));
    }, 200));
  }

  function renderCart(container) {
    const linesEl = container.querySelector("#pos-lines");
    const esDueno = Auth().esDueno();
    if (carrito.length === 0) {
      linesEl.innerHTML = `<div class="empty-state" style="padding:20px"><span class="empty-icon">🛒</span>Carrito vacío</div>`;
    } else {
      linesEl.innerHTML = carrito.map((l, i) => `
        <div class="cart-line">
          <div class="cl-main">
            <div class="cl-title">${U().escapeHtml(l.productoNombre)}</div>
            <div class="cl-sub">${U().escapeHtml(l.color)} · T.${U().escapeHtml(l.tallaNombre)} · ${U().money(l.precioUnitario)}</div>
          </div>
          <div class="qty-stepper">
            <button data-menos="${i}">-</button><span>${l.cantidad}</span><button data-mas="${i}">+</button>
          </div>
          <button class="ghost icon-btn" data-quitar="${i}">✕</button>
        </div>`).join("");
      linesEl.querySelectorAll("[data-menos]").forEach((b) => b.addEventListener("click", () => { const i = Number(b.dataset.menos); carrito[i].cantidad--; if (carrito[i].cantidad <= 0) carrito.splice(i, 1); renderCart(container); }));
      linesEl.querySelectorAll("[data-mas]").forEach((b) => b.addEventListener("click", () => { const i = Number(b.dataset.mas); if (carrito[i].cantidad < carrito[i].disponibleMax) carrito[i].cantidad++; else U().toast("No hay más disponible", "error"); renderCart(container); }));
      linesEl.querySelectorAll("[data-quitar]").forEach((b) => b.addEventListener("click", () => { carrito.splice(Number(b.dataset.quitar), 1); renderCart(container); }));
    }
    const totalesEl = container.querySelector("#pos-totales");
    const { subtotal, total } = global.App.Sales.calcularTotales(carrito, descuentoGlobal, []);
    totalesEl.innerHTML = `
      <div class="cart-total-row"><span>Subtotal</span><span>${U().money(subtotal)}</span></div>
      ${esDueno ? `<div class="cart-total-row"><span>Descuento</span><span><input id="pos-descuento" type="number" min="0" step="0.01" value="${descuentoGlobal}" style="width:90px;text-align:right;min-height:32px;padding:4px 8px"></span></div>` : (descuentoGlobal ? `<div class="cart-total-row"><span>Descuento</span><span>-${U().money(descuentoGlobal)}</span></div>` : "")}
      <div class="cart-total-row grand"><span>TOTAL</span><span>${U().money(total)}</span></div>`;
    if (esDueno) totalesEl.querySelector("#pos-descuento")?.addEventListener("change", (e) => { descuentoGlobal = Number(e.target.value) || 0; renderCart(container); });
    container.querySelector("#pos-cobrar").disabled = carrito.length === 0;
  }

  async function abrirCobro(container) {
    if (carrito.length === 0) return;
    const { subtotal, total } = global.App.Sales.calcularTotales(carrito, descuentoGlobal, []);
    const overlay = U().openModal(`
      <div class="modal-header"><h3>Cobrar</h3></div>
      <div class="cart-total-row grand"><span>TOTAL</span><span id="cobro-total">${U().money(total)}</span></div>
      <label>Método de pago</label>
      <div class="tabs" id="cobro-metodos">
        <button data-m="efectivo" class="active">Efectivo</button>
        <button data-m="transferencia">Transferencia</button>
        <button data-m="tarjeta">Tarjeta</button>
        <button data-m="otro">Otro</button>
      </div>
      <div id="cobro-efectivo">
        <label>Recibido</label><input id="cobro-recibido" type="number" step="0.01" value="${total.toFixed(2)}">
        <div class="keypad-quick">
          ${[100, 200, 500, 1000].map((n) => `<button data-quick="${n}">$${n}</button>`).join("")}
        </div>
        <div class="cart-total-row"><span>Cambio</span><span id="cobro-cambio">${U().money(0)}</span></div>
      </div>
      <button class="primary block" id="cobro-confirmar" style="margin-top:14px">Confirmar venta</button>
    `, { maxWidth: "420px" });

    let metodo = "efectivo";
    function actualizarCambio() {
      const recibido = Number(overlay.querySelector("#cobro-recibido")?.value) || 0;
      overlay.querySelector("#cobro-cambio").textContent = U().money(Math.max(0, recibido - total));
    }
    overlay.querySelectorAll("#cobro-metodos [data-m]").forEach((b) => b.addEventListener("click", () => {
      metodo = b.dataset.m;
      overlay.querySelectorAll("#cobro-metodos [data-m]").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      overlay.querySelector("#cobro-efectivo").style.display = metodo === "efectivo" ? "" : "none";
    }));
    overlay.querySelectorAll("[data-quick]").forEach((b) => b.addEventListener("click", () => { overlay.querySelector("#cobro-recibido").value = b.dataset.quick; actualizarCambio(); }));
    overlay.querySelector("#cobro-recibido").addEventListener("input", actualizarCambio);

    overlay.querySelector("#cobro-confirmar").addEventListener("click", async () => {
      const usuario = Auth().usuarioActual();
      const turno = await global.App.CashRegister.turnoAbierto();
      let pagos;
      if (metodo === "efectivo") {
        const recibido = Number(overlay.querySelector("#cobro-recibido").value) || 0;
        if (recibido + 0.009 < total) { U().toast("El efectivo recibido no cubre el total", "error"); return; }
        pagos = [{ metodo: "efectivo", monto: total, referencia: "" }];
      } else {
        pagos = [{ metodo, monto: total, referencia: "" }];
      }
      try {
        const resultado = await global.App.Sales.registrarVenta({
          clienteId: clienteSeleccionado ? clienteSeleccionado.id : null,
          usuarioId: usuario.id, turnoId: turno ? turno.id : null,
          items: carrito, pagos, descuentoGlobalImporte: descuentoGlobal,
        });
        overlay.remove();
        U().toast(`Venta ${resultado.folio} registrada`, "success");
        const cfg = await global.App.Settings.obtener();
        global.App.Documents.ticketVenta(
          { ...resultado, createdAt: U().nowISO() }, clienteSeleccionado, usuario, cfg
        );
        carrito = []; descuentoGlobal = 0; clienteSeleccionado = null;
        render(container);
      } catch (err) { U().toast(err.message, "error"); }
    });
  }

  global.App = global.App || {};
  global.App.UI.registerScreen("venta", { title: "Nueva venta", render });
})(window);
