/* ==========================================================================
   App.Auth — usuarios (DUEÑO / TRABAJADORA), PIN, sesión, permisos.
   Fase 2 del spec. Restricción del negocio: sólo estos dos roles.
   ========================================================================== */
(function (global) {
  "use strict";
  const DB = () => global.App.Database;
  const U = () => global.App.Util;

  const SESSION_KEY = "bebitos_session";

  // Permisos exclusivos de DUEÑO (todo lo demás en la lista de TRABAJADORA).
  const PERMISOS_TRABAJADORA = new Set([
    "pos.vender",
    "pos.cobrar",
    "productos.consultar",
    "productos.consultar_precio",
    "productos.consultar_talla",
    "productos.consultar_existencia",
    "clientes.crear",
    "clientes.consultar",
    "apartados.crear",
    "apartados.abono",
    "documentos.imprimir",
    "caja.consultar_propia",
  ]);

  // Permisos que DUEÑO tiene y que jamás se otorgan a TRABAJADORA (documentado
  // explícitamente por claridad, aunque el check real es "rol === dueno").
  const PERMISOS_SOLO_DUENO = new Set([
    "productos.costo", "productos.utilidad", "productos.modificar", "productos.eliminar",
    "precios.modificar", "descuentos.aplicar",
    "inventario.ajustar", "inventario.administrar",
    "apartados.cancelar",
    "usuarios.administrar",
    "sucursales.administrar",
    "compras.registrar", "proveedores.administrar",
    "caja.abrir", "caja.cerrar",
    "reportes.ver", "reportes.utilidad",
    "respaldo.exportar", "respaldo.restaurar",
    "configuracion.critica",
    "auditoria.consultar",
    "licencia.administrar",
  ]);

  let usuarioCache = null;

  async function seedInicial() {
    const usuarios = await DB().getAll("usuarios");
    if (usuarios.length > 0) return;
    const saltDueno = U().randomSalt();
    const saltTrabajadora = U().randomSalt();
    await DB().add("usuarios", {
      nombre: "Dueño/a",
      rol: "dueno",
      pinSalt: saltDueno,
      pinHash: await U().hashPin("1234", saltDueno),
      avatar: "👑",
      activo: true,
      debeCambiarPin: true,
      createdAt: U().nowISO(),
    });
    await DB().add("usuarios", {
      nombre: "Trabajadora",
      rol: "trabajadora",
      pinSalt: saltTrabajadora,
      pinHash: await U().hashPin("1111", saltTrabajadora),
      avatar: "🧷",
      activo: true,
      debeCambiarPin: true,
      createdAt: U().nowISO(),
    });
  }

  async function listarUsuarios() {
    const all = await DB().getAll("usuarios");
    return all.filter((u) => u.activo !== false);
  }

  async function login(usuarioId, pin, recordar) {
    const usuario = await DB().get("usuarios", usuarioId);
    if (!usuario || usuario.activo === false) return { ok: false, error: "Usuario no disponible." };
    const hash = await U().hashPin(pin, usuario.pinSalt);
    if (hash !== usuario.pinHash) {
      await global.App.Audit.registrar("login.fallido", "usuarios", usuarioId, { motivo: "pin_incorrecto" });
      return { ok: false, error: "PIN incorrecto." };
    }
    usuarioCache = usuario;
    const sessionData = JSON.stringify({ usuarioId: usuario.id, ts: Date.now() });
    if (recordar) {
      localStorage.setItem(SESSION_KEY, sessionData);
    } else {
      sessionStorage.setItem(SESSION_KEY, sessionData);
    }
    await global.App.Audit.registrar("login", "usuarios", usuario.id, { rol: usuario.rol });
    return { ok: true, usuario };
  }

  function leerSesionGuardada() {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }

  async function restaurarSesion() {
    const s = leerSesionGuardada();
    if (!s) return null;
    const usuario = await DB().get("usuarios", s.usuarioId);
    if (!usuario || usuario.activo === false) { cerrarSesion(); return null; }
    usuarioCache = usuario;
    return usuario;
  }

  function cerrarSesion() {
    if (usuarioCache) {
      global.App.Audit.registrar("logout", "usuarios", usuarioCache.id, {});
    }
    usuarioCache = null;
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  }

  function usuarioActual() { return usuarioCache; }

  function esDueno() { return !!usuarioCache && usuarioCache.rol === "dueno"; }

  function puede(codigo) {
    if (!usuarioCache) return false;
    if (usuarioCache.rol === "dueno") return true;
    return PERMISOS_TRABAJADORA.has(codigo);
  }

  async function cambiarPin(usuarioId, pinNuevo) {
    const usuario = await DB().get("usuarios", usuarioId);
    if (!usuario) throw new Error("Usuario no encontrado.");
    usuario.pinSalt = U().randomSalt();
    usuario.pinHash = await U().hashPin(pinNuevo, usuario.pinSalt);
    usuario.debeCambiarPin = false;
    await DB().put("usuarios", usuario);
    await global.App.Audit.registrar("usuario.pin_cambiado", "usuarios", usuarioId, {});
    if (usuarioCache && usuarioCache.id === usuarioId) usuarioCache = usuario;
  }

  async function actualizarPerfil(usuarioId, { nombre, avatar }) {
    const usuario = await DB().get("usuarios", usuarioId);
    if (!usuario) throw new Error("Usuario no encontrado.");
    if (nombre) usuario.nombre = nombre;
    if (avatar) usuario.avatar = avatar;
    await DB().put("usuarios", usuario);
    if (usuarioCache && usuarioCache.id === usuarioId) usuarioCache = usuario;
    await global.App.Audit.registrar("usuario.perfil_actualizado", "usuarios", usuarioId, {});
  }

  global.App = global.App || {};
  global.App.Auth = {
    seedInicial,
    listarUsuarios,
    login,
    restaurarSesion,
    cerrarSesion,
    usuarioActual,
    esDueno,
    puede,
    cambiarPin,
    actualizarPerfil,
    PERMISOS_TRABAJADORA,
    PERMISOS_SOLO_DUENO,
  };
})(window);
