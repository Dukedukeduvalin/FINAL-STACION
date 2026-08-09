/* ==========================================================================
   main.js — arranque de BEBITOS SUITE.
   Orden: licencia -> sesión -> app. Ver CLAUDE.md para las reglas del proyecto.
   ========================================================================== */
(function (global) {
  "use strict";

  async function seedDatosIniciales() {
    await global.App.Auth.seedInicial();
    await global.App.Catalog.seedTallas();
    await global.App.Catalog.seedCategorias();
    await global.App.Settings.seedInicial();
  }

  async function arrancar() {
    await global.App.Database.open();
    await seedDatosIniciales();

    const estado = await global.App.LicenseManager.estadoActual();
    if (estado.status !== "activa") {
      global.App.UIAuth.mostrarActivacion(estado);
      return;
    }

    const usuario = await global.App.Auth.restaurarSesion();
    if (usuario) entrarApp(usuario);
    else global.App.UIAuth.mostrarLogin();
  }

  function entrarApp(usuario) {
    global.App.UIAuth.showTopScreen("screen-app");
    global.App.UI.refreshChrome();
    global.App.UI.go("home", {}, { replace: true });
  }

  function mostrarLogin() {
    global.App.UIAuth.mostrarLogin();
  }

  global.App = global.App || {};
  global.App.Main = { arrancar, entrarApp, mostrarLogin };

  document.addEventListener("DOMContentLoaded", () => {
    arrancar().catch((err) => {
      console.error(err);
      global.App.Util.toast("Error al iniciar: " + err.message, "error");
    });
  });
})(window);
