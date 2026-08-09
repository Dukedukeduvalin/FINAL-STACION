/* ==========================================================================
   App.UIAuth — pantallas de Licencia y Login (Fase 2 / 14).
   ========================================================================== */
(function (global) {
  "use strict";
  const U = () => global.App.Util;

  function showTopScreen(name) {
    ["screen-licencia", "screen-login", "screen-app"].forEach((id) => {
      document.getElementById(id).classList.toggle("active", id === name);
    });
  }

  // ------------------------------------------------------------- Licencia
  function mostrarActivacion(estado) {
    showTopScreen("screen-licencia");
    const deviceId = global.App.LicenseManager.deviceId();
    const mensajes = {
      no_existe: "Este dispositivo aún no tiene una licencia activa.",
      invalida: "La licencia guardada no es válida para este dispositivo.",
      vencida: "Tu licencia venció. Contacta al proveedor del software para renovarla.",
      bloqueada: "Esta licencia fue bloqueada. Contacta al proveedor del software.",
    };
    document.getElementById("licencia-sub").textContent = "Activar software";
    document.getElementById("licencia-contenido").innerHTML = `
      <p class="text-soft" style="font-size:13px">${U().escapeHtml(mensajes[estado.status] || mensajes.no_existe)}</p>
      <label>Nombre del negocio</label>
      <input id="lic-negocio" value="BEBITOS">
      <label>Device ID (envíalo a tu proveedor para generar la licencia)</label>
      <div class="field-row">
        <input id="lic-device" value="${deviceId}" readonly>
        <button class="ghost" id="lic-copy" style="flex:0 0 auto">Copiar</button>
      </div>
      <label>Clave de licencia</label>
      <textarea id="lic-key" rows="4" placeholder="Pega aquí la clave que te compartió tu proveedor"></textarea>
      <button class="primary block" id="lic-activar" style="margin-top:14px">ACTIVAR SOFTWARE</button>
    `;
    document.getElementById("lic-copy").addEventListener("click", () => {
      navigator.clipboard?.writeText(deviceId).then(() => U().toast("Device ID copiado", "success"));
    });
    document.getElementById("lic-activar").addEventListener("click", async () => {
      const negocio = document.getElementById("lic-negocio").value.trim();
      const key = document.getElementById("lic-key").value.trim();
      if (!key) { U().toast("Pega la clave de licencia", "error"); return; }
      const res = await global.App.LicenseManager.activar(key, negocio);
      if (!res.ok) { U().toast(res.error, "error"); return; }
      U().toast("Licencia activada", "success");
      global.App.Main.arrancar();
    });
  }

  // ---------------------------------------------------------------- Login
  let usuarioSeleccionado = null;
  let pinBuffer = "";

  async function mostrarLogin() {
    showTopScreen("screen-login");
    pinBuffer = "";
    usuarioSeleccionado = null;
    document.getElementById("login-pin-area").classList.add("hidden");
    const usuarios = await global.App.Auth.listarUsuarios();
    const cont = document.getElementById("login-usuarios");
    cont.innerHTML = usuarios.map((u) => `
      <button class="user-chip" data-uid="${u.id}">
        <span class="avatar">${u.avatar || u.nombre[0]}</span>
        <span>${U().escapeHtml(u.nombre)}</span>
      </button>`).join("");
    cont.querySelectorAll("[data-uid]").forEach((btn) => {
      btn.addEventListener("click", () => seleccionarUsuario(Number(btn.dataset.uid), usuarios));
    });
    renderPinPad();
    global.App.UI.refreshChrome();
  }

  function seleccionarUsuario(id, usuarios) {
    usuarioSeleccionado = usuarios.find((u) => u.id === id);
    pinBuffer = "";
    document.querySelectorAll(".user-chip").forEach((c) => c.classList.toggle("selected", Number(c.dataset.uid) === id));
    document.getElementById("login-pin-area").classList.remove("hidden");
    renderPinDots();
  }

  function renderPinDots() {
    document.getElementById("login-pin-dots").innerHTML = [0, 1, 2, 3]
      .map((i) => `<span class="dot ${i < pinBuffer.length ? "filled" : ""}"></span>`).join("");
  }

  function renderPinPad() {
    const teclas = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "OK"];
    document.getElementById("login-pin-pad").innerHTML = teclas.map((k) => `<button data-key="${k}">${k}</button>`).join("");
    document.querySelectorAll("#login-pin-pad [data-key]").forEach((btn) => {
      btn.addEventListener("click", () => onPinKey(btn.dataset.key));
    });
  }

  async function onPinKey(key) {
    if (!usuarioSeleccionado) return;
    if (key === "⌫") { pinBuffer = pinBuffer.slice(0, -1); renderPinDots(); return; }
    if (key === "OK") { await intentarLogin(); return; }
    if (pinBuffer.length >= 4) return;
    pinBuffer += key;
    renderPinDots();
    if (pinBuffer.length === 4) await intentarLogin();
  }

  async function intentarLogin() {
    if (pinBuffer.length !== 4) { U().toast("Ingresa los 4 dígitos", "error"); return; }
    const recordar = document.getElementById("login-recordar").checked;
    const res = await global.App.Auth.login(usuarioSeleccionado.id, pinBuffer, recordar);
    pinBuffer = "";
    if (!res.ok) {
      renderPinDots();
      U().toast(res.error, "error");
      return;
    }
    if (res.usuario.debeCambiarPin) {
      await pedirCambioPin(res.usuario);
    }
    global.App.Main.entrarApp(res.usuario);
  }

  function pedirCambioPin(usuario) {
    return new Promise((resolve) => {
      const overlay = U().openModal(`
        <div class="modal-header"><h3>Configura tu PIN</h3></div>
        <p class="text-soft">Por seguridad, cambia el PIN de fábrica antes de continuar.</p>
        <label>Nuevo PIN (4 dígitos)</label>
        <input id="np1" inputmode="numeric" maxlength="4" pattern="[0-9]*">
        <label>Confirma el PIN</label>
        <input id="np2" inputmode="numeric" maxlength="4" pattern="[0-9]*">
        <button class="primary block" id="np-guardar" style="margin-top:14px">Guardar PIN</button>
      `, { persistent: true, maxWidth: "360px" });
      overlay.querySelector("#np-guardar").addEventListener("click", async () => {
        const a = overlay.querySelector("#np1").value.trim();
        const b = overlay.querySelector("#np2").value.trim();
        if (!/^\d{4}$/.test(a)) { U().toast("El PIN debe tener 4 dígitos", "error"); return; }
        if (a !== b) { U().toast("Los PIN no coinciden", "error"); return; }
        await global.App.Auth.cambiarPin(usuario.id, a);
        overlay.remove();
        U().toast("PIN actualizado", "success");
        resolve();
      });
    });
  }

  global.App = global.App || {};
  global.App.UIAuth = { mostrarActivacion, mostrarLogin, showTopScreen };
})(window);
