/* ==========================================================================
   App.Settings — configuración y personalización del negocio (Fase 13).
   ========================================================================== */
(function (global) {
  "use strict";
  const DB = () => global.App.Database;
  const U = () => global.App.Util;

  const CLAVE = "negocio";

  const DEFAULTS = {
    clave: CLAVE,
    nombre: "BEBITOS",
    direccion: "C. Juárez #320 Int. 3, Pasaje San Antonio, Zona Centro, Aguascalientes",
    whatsapp: "449 197 1053",
    telefono: "449 994 2010",
    horario: "Lunes a Sábado 11:00 a 19:30 hrs\nDomingos 11:00 a 15:30 hrs",
    mensajeTicket: "¡Gracias por tu compra! Cambios con ticket dentro de 5 días.",
    colorPrimario: "#c98a9a",
    colorSecundario: "#d4af7a",
    logoFotoId: null,
    ticketAncho: "58", // 58 | 80 | carta
    stockBajoDefault: 2,
  };

  async function seedInicial() {
    const existente = await DB().get("configuracion", CLAVE);
    if (!existente) await DB().put("configuracion", DEFAULTS);
  }

  async function obtener() {
    const cfg = await DB().get("configuracion", CLAVE);
    return Object.assign({}, DEFAULTS, cfg || {});
  }

  async function actualizar(cambios) {
    const actual = await obtener();
    const nuevo = Object.assign({}, actual, cambios, { clave: CLAVE });
    await DB().put("configuracion", nuevo);
    aplicarTema(nuevo);
    await global.App.Audit.registrar("configuracion.modificada", "configuracion", CLAVE, cambios);
    return nuevo;
  }

  function aplicarTema(cfg) {
    if (!cfg) return;
    const root = document.documentElement.style;
    if (cfg.colorPrimario) root.setProperty("--color-primary", cfg.colorPrimario);
    if (cfg.colorSecundario) root.setProperty("--color-secondary", cfg.colorSecundario);
  }

  global.App = global.App || {};
  global.App.Settings = { seedInicial, obtener, actualizar, aplicarTema, DEFAULTS };
})(window);
