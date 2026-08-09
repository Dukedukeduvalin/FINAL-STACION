/* ==========================================================================
   App.Customers — clientes (Fase 6).
   ========================================================================== */
(function (global) {
  "use strict";
  const DB = () => global.App.Database;
  const U = () => global.App.Util;
  const Audit = () => global.App.Audit;

  const Customers = {
    async listar(texto) {
      let all = await DB().getAll("clientes");
      if (texto) {
        const t = texto.toLowerCase();
        all = all.filter((c) => (c.nombre || "").toLowerCase().includes(t) || (c.telefono || "").includes(t));
      }
      return all.sort((a, b) => (a.nombre || "").localeCompare(b.nombre || ""));
    },

    async obtener(id) { return DB().get("clientes", id); },

    async crear({ nombre, telefono, whatsapp, cumpleanos, notas }) {
      const id = await DB().add("clientes", {
        nombre, telefono: telefono || "", whatsapp: whatsapp || "",
        cumpleanos: cumpleanos || null, notas: notas || "", createdAt: U().nowISO(),
      });
      await Audit().registrar("cliente.creado", "clientes", id, { nombre });
      return id;
    },

    async editar(id, cambios) {
      const c = await DB().get("clientes", id);
      if (!c) throw new Error("Cliente no encontrado.");
      Object.assign(c, cambios);
      await DB().put("clientes", c);
      await Audit().registrar("cliente.editado", "clientes", id, cambios);
    },

    /** Resumen para la ficha de cliente: compras, apartados, abonos, saldo. */
    async resumen(id) {
      const [ventas, apartados] = await Promise.all([
        DB().getAllByIndex("ventas", "clienteId", id),
        DB().getAllByIndex("apartados", "clienteId", id),
      ]);
      const ventasCompletadas = ventas.filter((v) => v.estado === "completada");
      let saldoPendiente = 0;
      let totalAbonado = 0;
      const abonosPorApartado = await Promise.all(apartados.map((a) => DB().getAllByIndex("abonos", "apartadoId", a.id)));
      apartados.forEach((a, i) => {
        if (a.estado === "activo" || a.estado === "vencido") saldoPendiente += a.saldo;
        (abonosPorApartado[i] || []).forEach((ab) => { totalAbonado += ab.importe; });
      });
      const montoAcumulado = ventasCompletadas.reduce((s, v) => s + v.total, 0);
      const ultimaCompra = ventasCompletadas.length
        ? ventasCompletadas.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0].createdAt
        : null;
      return {
        ventas: ventasCompletadas.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
        apartados: apartados.sort((a, b) => new Date(b.fecha) - new Date(a.fecha)),
        montoAcumulado, saldoPendiente, totalAbonado, ultimaCompra,
      };
    },
  };

  global.App = global.App || {};
  global.App.Customers = Customers;
})(window);
