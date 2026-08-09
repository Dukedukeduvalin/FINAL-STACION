/* ==========================================================================
   App.Reports — reportes de ventas, inventario, apartados, utilidad (Fase 10).
   Sólo cálculo de datos; el pintado de tablas/gráficas SVG vive en ui.js.
   ========================================================================== */
(function (global) {
  "use strict";
  const DB = () => global.App.Database;

  function rangoPreset(preset) {
    const ahora = new Date();
    const hasta = new Date(ahora); hasta.setHours(23, 59, 59, 999);
    let desde = new Date(ahora); desde.setHours(0, 0, 0, 0);
    if (preset === "semana") desde.setDate(desde.getDate() - 6);
    if (preset === "mes") desde.setDate(1);
    if (preset === "anio") { desde.setMonth(0); desde.setDate(1); }
    return { desde: desde.toISOString(), hasta: hasta.toISOString() };
  }

  async function ventasPorPeriodo(desdeISO, hastaISO) {
    const all = await DB().getAll("ventas");
    const ventas = all.filter((v) => v.estado === "completada" &&
      new Date(v.createdAt) >= new Date(desdeISO) && new Date(v.createdAt) <= new Date(hastaISO));
    const totalVentas = ventas.reduce((s, v) => s + v.total, 0);
    const numOperaciones = ventas.length;
    const ticketPromedio = numOperaciones ? totalVentas / numOperaciones : 0;
    return { ventas, totalVentas, numOperaciones, ticketPromedio };
  }

  async function productosMasVendidos(desdeISO, hastaISO, limite) {
    const { ventas } = await ventasPorPeriodo(desdeISO, hastaISO);
    const porProducto = new Map();
    const porTalla = new Map();
    ventas.forEach((v) => {
      v.items.forEach((it) => {
        const keyP = it.productoNombre + " " + (it.modelo || "");
        porProducto.set(keyP, (porProducto.get(keyP) || 0) + it.cantidad);
        porTalla.set(it.tallaNombre, (porTalla.get(it.tallaNombre) || 0) + it.cantidad);
      });
    });
    const top = (map) => Array.from(map.entries()).map(([nombre, cantidad]) => ({ nombre, cantidad }))
      .sort((a, b) => b.cantidad - a.cantidad).slice(0, limite || 10);
    return { productos: top(porProducto), tallas: top(porTalla) };
  }

  async function inventarioValorizado() {
    const vista = await global.App.Inventory.vistaCompleta();
    const productos = await DB().getAll("productos");
    const productosPorId = new Map(productos.map((p) => [p.id, p]));
    let valorCosto = 0, valorVenta = 0, agotados = 0, bajoStock = 0, reservadoTotal = 0;
    vista.forEach((v) => {
      const producto = productosPorId.get(v.productoId);
      if (!producto) return;
      valorCosto += v.existenciaFisica * (producto.costo || 0);
      valorVenta += v.existenciaFisica * (producto.precioVenta || 0);
      reservadoTotal += v.reservado;
      if (v.estado === "agotado") agotados++;
      if (v.estado === "bajo_stock") bajoStock++;
    });
    return { valorCosto, valorVenta, agotados, bajoStock, reservadoTotal, totalVariantes: vista.length };
  }

  async function apartadosResumen() {
    const all = await DB().getAll("apartados");
    const abonos = await DB().getAll("abonos");
    const activos = all.filter((a) => a.estado === "activo");
    const vencidos = all.filter((a) => a.estado === "vencido");
    const liquidados = all.filter((a) => a.estado === "liquidado");
    const saldoPendienteTotal = [...activos, ...vencidos].reduce((s, a) => s + a.saldo, 0);
    const abonosRecibidos = abonos.reduce((s, a) => s + a.importe, 0);
    const productosReservados = [...activos, ...vencidos, ...liquidados].reduce((s, a) => s + a.cantidad, 0);
    return { activos, vencidos, liquidados, saldoPendienteTotal, abonosRecibidos, productosReservados };
  }

  /** Aproximación (no contabilidad fiscal): ventas del periodo menos el
   * costo actual registrado de la mercancía vendida. */
  async function utilidadEstimada(desdeISO, hastaISO) {
    const { ventas, totalVentas } = await ventasPorPeriodo(desdeISO, hastaISO);
    const [variantes, productos] = await Promise.all([DB().getAll("variantes"), DB().getAll("productos")]);
    const productosPorId = new Map(productos.map((p) => [p.id, p]));
    const variantesPorId = new Map(variantes.map((v) => [v.id, v]));
    let costoTotal = 0;
    ventas.forEach((v) => {
      v.items.forEach((it) => {
        const variante = variantesPorId.get(it.varianteId);
        const producto = variante ? productosPorId.get(variante.productoId) : null;
        costoTotal += (producto ? producto.costo || 0 : 0) * it.cantidad;
      });
    });
    return { totalVentas, costoTotal, resultadoEstimado: totalVentas - costoTotal };
  }

  global.App = global.App || {};
  global.App.Reports = {
    rangoPreset, ventasPorPeriodo, productosMasVendidos,
    inventarioValorizado, apartadosResumen, utilidadEstimada,
  };
})(window);
