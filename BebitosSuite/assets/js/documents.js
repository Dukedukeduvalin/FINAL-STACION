/* ==========================================================================
   App.Documents — plantillas imprimibles (@media print) y export CSV (Fase 11).
   ========================================================================== */
(function (global) {
  "use strict";
  const U = () => global.App.Util;

  function imprimir(html, ancho) {
    let area = document.getElementById("print-area");
    if (!area) {
      area = document.createElement("div");
      area.id = "print-area";
      document.body.appendChild(area);
    }
    area.className = ancho === "80" ? "ticket-80" : ancho === "carta" ? "doc-letter" : "ticket-58";
    area.innerHTML = html;
    window.print();
  }

  function encabezado(config, titulo) {
    return `
      <div class="p-center">
        ${config.logoUrl ? `<img src="${config.logoUrl}" style="width:46px;height:46px;border-radius:10px;object-fit:cover" />` : ""}
        <div style="font-weight:800;font-size:1.15em;margin-top:4px">${U().escapeHtml(config.nombre || "BEBITOS")}</div>
        <div style="font-size:.85em">${U().escapeHtml(config.direccion || "")}</div>
        <div style="font-size:.85em">Tel/WhatsApp: ${U().escapeHtml(config.telefono || config.whatsapp || "")}</div>
      </div>
      <div class="p-line"></div>
      <div class="p-center" style="font-weight:700">${titulo}</div>
      <div class="p-line"></div>`;
  }

  function ticketVenta(venta, cliente, usuario, config) {
    const filas = venta.items.map((it) => `
      <tr>
        <td>${it.cantidad}x ${U().escapeHtml(it.productoNombre)}<br><span style="font-size:.85em">${U().escapeHtml(it.modelo || "")} ${U().escapeHtml(it.color)} T.${U().escapeHtml(it.tallaNombre)}</span></td>
        <td style="text-align:right">${U().money(it.subtotal)}</td>
      </tr>`).join("");
    const pagos = venta.pagos.map((p) => `<tr><td>${U().escapeHtml(p.metodo)}</td><td style="text-align:right">${U().money(p.monto)}</td></tr>`).join("");
    const html = `
      ${encabezado(config, "TICKET DE VENTA")}
      <div>Folio: <b>${venta.folio}</b></div>
      <div>Fecha: ${U().fechaHora(venta.createdAt)}</div>
      <div>Atendió: ${U().escapeHtml(usuario ? usuario.nombre : "")}</div>
      ${cliente ? `<div>Cliente: ${U().escapeHtml(cliente.nombre)}</div>` : ""}
      <div class="p-line"></div>
      <table>${filas}</table>
      <div class="p-line"></div>
      <table>
        <tr><td>Subtotal</td><td style="text-align:right">${U().money(venta.subtotal)}</td></tr>
        ${venta.descuento ? `<tr><td>Descuento</td><td style="text-align:right">-${U().money(venta.descuento)}</td></tr>` : ""}
        <tr><td style="font-weight:800">TOTAL</td><td style="text-align:right;font-weight:800">${U().money(venta.total)}</td></tr>
      </table>
      <div class="p-line"></div>
      <table>${pagos}${venta.cambio ? `<tr><td>Cambio</td><td style="text-align:right">${U().money(venta.cambio)}</td></tr>` : ""}</table>
      <div class="p-line"></div>
      <div class="p-center" style="font-size:.85em">${U().escapeHtml(config.mensajeTicket || "")}</div>`;
    imprimir(html, config.ticketAncho);
  }

  function comprobanteApartado(apartado, cliente, abonos, config) {
    const filasAbonos = abonos.map((a) => `<tr><td>${U().fecha(a.fecha)}</td><td>${a.folio}</td><td style="text-align:right">${U().money(a.importe)}</td></tr>`).join("");
    const html = `
      ${encabezado(config, "COMPROBANTE DE APARTADO")}
      <div>Folio: <b>${apartado.folio}</b></div>
      <div>Cliente: ${U().escapeHtml(cliente ? cliente.nombre : "")}</div>
      <div>Tel: ${U().escapeHtml(cliente ? cliente.telefono : "")}</div>
      <div class="p-line"></div>
      <div>${U().escapeHtml(apartado.productoNombre)} ${U().escapeHtml(apartado.modelo || "")}</div>
      <div>Color: ${U().escapeHtml(apartado.color)} · Talla: ${U().escapeHtml(apartado.tallaNombre)}</div>
      <div>Cantidad: ${apartado.cantidad}</div>
      <div class="p-line"></div>
      <table>
        <tr><td>Precio</td><td style="text-align:right">${U().money(apartado.total)}</td></tr>
        <tr><td>Anticipo</td><td style="text-align:right">${U().money(apartado.anticipo)}</td></tr>
        <tr><td style="font-weight:800">Saldo</td><td style="text-align:right;font-weight:800">${U().money(apartado.saldo)}</td></tr>
      </table>
      <div class="p-line"></div>
      <div style="font-weight:700">Historial de abonos</div>
      <table>${filasAbonos || "<tr><td colspan=3>Sin abonos registrados</td></tr>"}</table>
      <div class="p-line"></div>
      <div>Fecha: ${U().fecha(apartado.fecha)} · Vence: ${apartado.fechaLimite ? U().fecha(apartado.fechaLimite) : "—"}</div>
      <div>Estado: ${apartado.estado.toUpperCase()}</div>`;
    imprimir(html, config.ticketAncho);
  }

  function comprobanteAbono(apartado, abono, saldoAnterior, saldoNuevo, config) {
    const html = `
      ${encabezado(config, "COMPROBANTE DE ABONO")}
      <div>Folio: <b>${abono.folio}</b></div>
      <div>Apartado: ${apartado.folio} — ${U().escapeHtml(apartado.productoNombre)}</div>
      <div class="p-line"></div>
      <table>
        <tr><td>Saldo anterior</td><td style="text-align:right">${U().money(saldoAnterior)}</td></tr>
        <tr><td>Abono</td><td style="text-align:right">${U().money(abono.importe)}</td></tr>
        <tr><td style="font-weight:800">Saldo nuevo</td><td style="text-align:right;font-weight:800">${U().money(saldoNuevo)}</td></tr>
      </table>
      <div class="p-line"></div>
      <div>Método: ${U().escapeHtml(abono.metodoPago)}</div>
      <div>Fecha: ${U().fechaHora(abono.fecha)}</div>`;
    imprimir(html, config.ticketAncho);
  }

  function corteCaja(turno, resumen, usuario, config) {
    const html = `
      ${encabezado(config, "CORTE DE CAJA")}
      <div>Folio: <b>${turno.folioCorte}</b></div>
      <div>Usuario: ${U().escapeHtml(usuario ? usuario.nombre : "")}</div>
      <div>Apertura: ${U().fechaHora(turno.fechaApertura)}</div>
      <div>Cierre: ${U().fechaHora(turno.fechaCierre)}</div>
      <div class="p-line"></div>
      <table>
        <tr><td>Monto inicial</td><td style="text-align:right">${U().money(turno.montoApertura)}</td></tr>
        <tr><td>Ventas efectivo</td><td style="text-align:right">${U().money(resumen.ventasEfectivo)}</td></tr>
        <tr><td>Ventas transferencia</td><td style="text-align:right">${U().money(resumen.ventasTransferencia)}</td></tr>
        <tr><td>Ventas tarjeta</td><td style="text-align:right">${U().money(resumen.ventasTarjeta)}</td></tr>
        <tr><td>Otros</td><td style="text-align:right">${U().money(resumen.ventasOtro)}</td></tr>
        <tr><td>Abonos efectivo</td><td style="text-align:right">${U().money(resumen.abonosEfectivo)}</td></tr>
        <tr><td>Abonos transferencia</td><td style="text-align:right">${U().money(resumen.abonosTransferencia)}</td></tr>
        <tr><td>Ingresos</td><td style="text-align:right">${U().money(resumen.ingresos)}</td></tr>
        <tr><td>Egresos</td><td style="text-align:right">-${U().money(resumen.egresos)}</td></tr>
      </table>
      <div class="p-line"></div>
      <table>
        <tr><td style="font-weight:800">Efectivo esperado</td><td style="text-align:right;font-weight:800">${U().money(turno.efectivoEsperado)}</td></tr>
        <tr><td>Efectivo contado</td><td style="text-align:right">${U().money(turno.efectivoContado)}</td></tr>
        <tr><td style="font-weight:800">Diferencia</td><td style="text-align:right;font-weight:800">${U().money(turno.diferencia)}</td></tr>
      </table>`;
    imprimir(html, config.ticketAncho);
  }

  function listaCompra(grupos, config) {
    const secciones = grupos.map((g) => `
      <div style="font-weight:700;margin-top:8px">${U().escapeHtml(g.proveedorNombre)}</div>
      <table>
        <tr><th>Producto</th><th>Color/Talla</th><th>Exist.</th><th>Comprar</th></tr>
        ${g.items.map((it) => `<tr><td>${U().escapeHtml(it.productoNombre)} ${U().escapeHtml(it.modelo || "")}</td><td>${U().escapeHtml(it.color)}/${U().escapeHtml(it.tallaNombre)}</td><td>${it.disponible}</td><td>${it.cantidadSugerida}</td></tr>`).join("")}
      </table>`).join("");
    const html = `${encabezado(config, "LISTA DE COMPRA — REPOSICIÓN SUGERIDA")}${secciones || "<div class='p-center'>Sin faltantes por ahora</div>"}`;
    imprimir(html, "carta");
  }

  function reporteGenerico(titulo, contenidoHtml, config) {
    imprimir(`${encabezado(config, titulo.toUpperCase())}${contenidoHtml}`, "carta");
  }

  // ------------------------------------------------------------------- CSV
  function csvVentas(ventas) {
    const headers = ["Folio", "Fecha", "Cliente", "Subtotal", "Descuento", "Total", "Estado"];
    const rows = ventas.map((v) => [v.folio, U().fechaHora(v.createdAt), v.clienteNombre || "", v.subtotal, v.descuento, v.total, v.estado]);
    return U().toCSV(rows, headers);
  }
  function csvProductos(productos) {
    const headers = ["SKU", "Nombre", "Modelo", "Costo", "Precio venta", "Stock mínimo", "Activo"];
    const rows = productos.map((p) => [p.sku, p.nombre, p.modelo, p.costo, p.precioVenta, p.stockMinimo, p.activo !== false ? "Sí" : "No"]);
    return U().toCSV(rows, headers);
  }
  function csvInventario(vista) {
    const headers = ["SKU", "Producto", "Color", "Talla", "Existencia", "Reservado", "Disponible", "Estado"];
    const rows = vista.map((v) => [v.sku, v.productoNombre, v.color, v.tallaNombre, v.existenciaFisica, v.reservado, v.disponible, v.estado]);
    return U().toCSV(rows, headers);
  }
  function csvClientes(clientes) {
    const headers = ["Nombre", "Teléfono", "WhatsApp", "Notas"];
    const rows = clientes.map((c) => [c.nombre, c.telefono, c.whatsapp, c.notas]);
    return U().toCSV(rows, headers);
  }
  function csvApartados(apartados) {
    const headers = ["Folio", "Producto", "Cliente", "Total", "Anticipo", "Saldo", "Estado", "Fecha límite"];
    const rows = apartados.map((a) => [a.folio, a.productoNombre, a.clienteNombre || "", a.total, a.anticipo, a.saldo, a.estado, a.fechaLimite ? U().fecha(a.fechaLimite) : ""]);
    return U().toCSV(rows, headers);
  }
  function csvCompras(compras) {
    const headers = ["Folio", "Fecha", "Proveedor", "Total"];
    const rows = compras.map((c) => [c.folio, U().fechaHora(c.createdAt), c.proveedorNombre || "", c.total]);
    return U().toCSV(rows, headers);
  }

  global.App = global.App || {};
  global.App.Documents = {
    imprimir, ticketVenta, comprobanteApartado, comprobanteAbono, corteCaja, listaCompra, reporteGenerico,
    csvVentas, csvProductos, csvInventario, csvClientes, csvApartados, csvCompras,
  };
})(window);
