/* ==========================================================================
   App.UI — núcleo de navegación SPA (router, shell, home). Fase 1/11.
   Los módulos ui-*.js registran sus pantallas con App.UI.registerScreen().
   ========================================================================== */
(function (global) {
  "use strict";
  const U = () => global.App.Util;

  const screens = {}; // name -> { render(params), title, nav }
  const historyStack = [];
  let current = null;

  const NAV_ITEMS = [
    { screen: "home", icon: "🏠", label: "Inicio" },
    { screen: "venta", icon: "🧾", label: "Venta" },
    { screen: "apartados", icon: "📎", label: "Apartados" },
    { screen: "inventario", icon: "📦", label: "Inventario" },
    { screen: "clientes", icon: "👥", label: "Clientes" },
  ];

  const HOME_TILES = [
    { screen: "venta", icon: "🧾", label: "NUEVA VENTA", accent: true, perm: "pos.vender" },
    { screen: "productos", icon: "👗", label: "PRODUCTOS" },
    { screen: "apartados", icon: "📎", label: "APARTADOS" },
    { screen: "inventario", icon: "📦", label: "INVENTARIO" },
    { screen: "clientes", icon: "👥", label: "CLIENTES" },
    { screen: "caja", icon: "💵", label: "CAJA", perm: "caja.consultar_propia" },
    { screen: "compras", icon: "🚚", label: "COMPRAS", ownerOnly: true },
    { screen: "reportes", icon: "📊", label: "REPORTES", ownerOnly: true },
    { screen: "configuracion", icon: "⚙️", label: "CONFIGURACIÓN" },
  ];

  function registerScreen(name, def) { screens[name] = def; }

  function contentEl() { return document.getElementById("content"); }

  async function go(name, params, opts) {
    opts = opts || {};
    if (!screens[name]) { console.error("Pantalla no registrada:", name); return; }
    if (!opts.replace && current) historyStack.push(current);
    current = { name, params };
    renderShellFor(name);
    contentEl().scrollTop = 0;
    try {
      await screens[name].render(contentEl(), params || {});
    } catch (err) {
      console.error(err);
      contentEl().innerHTML = `<div class="empty-state"><span class="empty-icon">⚠️</span>${U().escapeHtml(err.message || "Ocurrió un error.")}</div>`;
    }
  }

  function back() {
    const prev = historyStack.pop();
    if (prev) go(prev.name, prev.params, { replace: true });
    else go("home", {}, { replace: true });
  }

  function renderShellFor(name) {
    const def = screens[name];
    document.getElementById("topbar-title").textContent = (def && def.title) || "BEBITOS";
    document.getElementById("btn-back").classList.toggle("hidden", name === "home");
    renderBottomNav(name);
    const usuario = global.App.Auth.usuarioActual();
    document.getElementById("topbar-session").textContent = usuario ? `${usuario.nombre} · ${usuario.rol === "dueno" ? "Dueño/a" : "Trabajadora"}` : "";
  }

  function renderBottomNav(active) {
    const nav = document.getElementById("bottom-nav");
    nav.innerHTML = NAV_ITEMS.map((item) => `
      <button data-nav="${item.screen}" class="${active === item.screen ? "active" : ""}">
        <span class="nav-icon">${item.icon}</span>${item.label}
      </button>`).join("");
    nav.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => go(btn.dataset.nav, {}, { replace: true }));
    });
  }

  // ------------------------------------------------------------------ Home
  async function renderHome(container) {
    const usuario = global.App.Auth.usuarioActual();
    const esDueno = global.App.Auth.esDueno();
    let kpisHtml = "";
    if (esDueno) {
      const [ventasHoy, apResumen, invValor] = await Promise.all([
        global.App.Reports.ventasPorPeriodo(...Object.values(global.App.Reports.rangoPreset("hoy"))),
        global.App.Reports.apartadosResumen(),
        global.App.Reports.inventarioValorizado(),
      ]);
      kpisHtml = `
        <div class="kpi-row">
          <div class="kpi"><div class="kpi-value">${U().money(ventasHoy.totalVentas)}</div><div class="kpi-label">VENTAS HOY</div></div>
          <div class="kpi"><div class="kpi-value">${apResumen.activos.length + apResumen.vencidos.length}</div><div class="kpi-label">APARTADOS ACTIVOS</div></div>
          <div class="kpi"><div class="kpi-value">${U().money(apResumen.saldoPendienteTotal)}</div><div class="kpi-label">SALDO POR COBRAR</div></div>
          <div class="kpi"><div class="kpi-value">${invValor.agotados}</div><div class="kpi-label">PRODUCTOS AGOTADOS</div></div>
          <div class="kpi"><div class="kpi-value">${invValor.bajoStock}</div><div class="kpi-label">STOCK BAJO</div></div>
        </div>`;
    }
    const turno = await global.App.CashRegister.turnoAbierto();
    const cajaAviso = turno
      ? `<div class="badge ok" style="margin-bottom:10px">Caja abierta desde ${U().fechaHora(turno.fechaApertura)}</div>`
      : `<div class="badge warn" style="margin-bottom:10px">Caja cerrada — ábrela antes de vender para que cuadre el corte</div>`;

    const tiles = HOME_TILES.filter((t) => {
      if (t.ownerOnly && !esDueno) return false;
      if (t.perm && !global.App.Auth.puede(t.perm)) return false;
      return true;
    });

    container.innerHTML = `
      ${kpisHtml}
      ${cajaAviso}
      <div class="grid-home">
        ${tiles.map((t) => `
          <button class="home-tile ${t.accent ? "accent" : ""}" data-go="${t.screen}">
            <span class="tile-icon">${t.icon}</span>
            <span class="tile-label">${t.label}</span>
          </button>`).join("")}
      </div>`;
    container.querySelectorAll("[data-go]").forEach((btn) => btn.addEventListener("click", () => go(btn.dataset.go, {}, { replace: true })));
  }

  // -------------------------------------------------------- Utilidades UI
  const fotoUrlCache = new Map();
  async function fotoThumbUrl(fotoId) {
    if (!fotoId) return null;
    if (fotoUrlCache.has(fotoId)) return fotoUrlCache.get(fotoId);
    const foto = await global.App.Catalog.obtenerFoto(fotoId);
    if (!foto) return null;
    const url = U().blobToObjectUrl(foto.thumb || foto.full);
    fotoUrlCache.set(fotoId, url);
    return url;
  }
  async function fotoFullUrl(fotoId) {
    if (!fotoId) return null;
    const foto = await global.App.Catalog.obtenerFoto(fotoId);
    if (!foto) return null;
    return U().blobToObjectUrl(foto.full || foto.thumb);
  }

  function badgeEstado(estado) {
    const map = {
      normal: ["ok", "NORMAL"], bajo_stock: ["warn", "BAJO STOCK"], agotado: ["danger", "AGOTADO"],
      activo: ["info", "ACTIVO"], liquidado: ["ok", "LIQUIDADO"], vencido: ["danger", "VENCIDO"],
      cancelado: ["muted", "CANCELADO"], entregado: ["ok", "ENTREGADO"],
      abierto: ["ok", "ABIERTO"], cerrado: ["muted", "CERRADO"],
      completada: ["ok", "COMPLETADA"],
    };
    const [cls, label] = map[estado] || ["muted", (estado || "").toUpperCase()];
    return `<span class="badge ${cls}">${label}</span>`;
  }

  function refreshChrome() {
    global.App.Settings.obtener().then((cfg) => {
      document.getElementById("topbar-title").textContent = document.getElementById("topbar-title").textContent || cfg.nombre;
      global.App.Settings.aplicarTema(cfg);
      ["topbar-logo", "login-logo"].forEach((id) => {
        const el = document.getElementById(id);
        if (el && cfg.logoFotoId) fotoFullUrl(cfg.logoFotoId).then((url) => { if (url) el.src = url; });
      });
      const nombreEl = document.getElementById("login-negocio");
      if (nombreEl) nombreEl.textContent = cfg.nombre;
    });
  }

  global.App = global.App || {};
  global.App.UI = {
    registerScreen, go, back, contentEl, renderHome, refreshChrome,
    fotoThumbUrl, fotoFullUrl, badgeEstado,
  };

  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("btn-back").addEventListener("click", back);
    document.getElementById("btn-logout").addEventListener("click", async () => {
      const ok = await U().confirmDialog({ title: "Cerrar sesión", message: "¿Cerrar tu sesión actual?", confirmText: "Cerrar sesión" });
      if (!ok) return;
      global.App.Auth.cerrarSesion();
      global.App.Main.mostrarLogin();
    });
  });

  registerScreen("home", { title: "BEBITOS", render: renderHome });
})(window);
