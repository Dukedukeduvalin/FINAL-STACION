/* ==========================================================================
   App.Audit — bitácora de auditoría (fase 66 del spec).
   ========================================================================== */
(function (global) {
  "use strict";
  const DB = () => global.App.Database;

  async function registrar(accion, entidad, entidadId, info) {
    const usuario = global.App.Auth ? global.App.Auth.usuarioActual() : null;
    await DB().add("auditoria", {
      fecha: new Date().toISOString(),
      usuarioId: usuario ? usuario.id : null,
      usuarioNombre: usuario ? usuario.nombre : "sistema",
      accion,
      entidad,
      entidadId: entidadId != null ? entidadId : null,
      info: info || null,
    });
  }

  async function listar() {
    const all = await DB().getAll("auditoria");
    return all.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  }

  global.App = global.App || {};
  global.App.Audit = { registrar, listar };
})(window);
