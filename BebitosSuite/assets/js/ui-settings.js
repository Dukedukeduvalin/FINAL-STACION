/* ==========================================================================
   ui-settings.js — pantalla CONFIGURACIÓN (Fase 13) + Usuarios/Respaldo/Auditoría.
   ========================================================================== */
(function (global) {
  "use strict";
  const U = () => global.App.Util;
  const Auth = () => global.App.Auth;

  let tabActual = "perfil";

  async function render(container) {
    const esDueno = Auth().esDueno();
    const tabs = [{ id: "perfil", label: "Mi perfil" }];
    if (esDueno) tabs.push({ id: "negocio", label: "Negocio" }, { id: "usuarios", label: "Usuarios" }, { id: "respaldo", label: "Respaldo" }, { id: "auditoria", label: "Auditoría" });
    if (!tabs.find((t) => t.id === tabActual)) tabActual = "perfil";
    container.innerHTML = `<div class="tabs">${tabs.map((t) => `<button data-tab="${t.id}" class="${tabActual === t.id ? "active" : ""}">${t.label}</button>`).join("")}</div><div id="set-content"></div>`;
    container.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { tabActual = b.dataset.tab; render(container); }));
    const target = container.querySelector("#set-content");
    if (tabActual === "perfil") renderPerfil(target);
    else if (tabActual === "negocio") renderNegocio(target);
    else if (tabActual === "usuarios") renderUsuarios(target);
    else if (tabActual === "respaldo") renderRespaldo(target);
    else renderAuditoria(target);
  }

  function renderPerfil(el) {
    const usuario = Auth().usuarioActual();
    el.innerHTML = `
      <div class="card">
        <label>Nombre</label><input id="perfil-nombre" value="${U().escapeHtml(usuario.nombre)}">
        <label>Avatar (emoji)</label><input id="perfil-avatar" value="${U().escapeHtml(usuario.avatar || "")}" maxlength="2">
        <button class="secondary block" id="perfil-guardar" style="margin-top:10px">Guardar</button>
      </div>
      <div class="card" style="margin-top:12px">
        <div class="section-title mt-0">Cambiar PIN</div>
        <label>Nuevo PIN (4 dígitos)</label><input id="perfil-pin1" maxlength="4" inputmode="numeric">
        <label>Confirmar PIN</label><input id="perfil-pin2" maxlength="4" inputmode="numeric">
        <button class="ghost block" id="perfil-pin-guardar" style="margin-top:10px">Actualizar PIN</button>
      </div>`;
    el.querySelector("#perfil-guardar").addEventListener("click", async () => {
      await Auth().actualizarPerfil(usuario.id, { nombre: el.querySelector("#perfil-nombre").value.trim(), avatar: el.querySelector("#perfil-avatar").value.trim() });
      U().toast("Perfil actualizado", "success");
      global.App.UI.refreshChrome();
    });
    el.querySelector("#perfil-pin-guardar").addEventListener("click", async () => {
      const a = el.querySelector("#perfil-pin1").value, b = el.querySelector("#perfil-pin2").value;
      if (!/^\d{4}$/.test(a)) { U().toast("El PIN debe tener 4 dígitos", "error"); return; }
      if (a !== b) { U().toast("Los PIN no coinciden", "error"); return; }
      await Auth().cambiarPin(usuario.id, a);
      U().toast("PIN actualizado", "success");
    });
  }

  async function renderNegocio(el) {
    const cfg = await global.App.Settings.obtener();
    el.innerHTML = `
      <div class="form-grid">
        <div><label>Nombre del negocio</label><input id="n-nombre" value="${U().escapeHtml(cfg.nombre)}"></div>
        <div><label>Teléfono</label><input id="n-telefono" value="${U().escapeHtml(cfg.telefono)}"></div>
        <div><label>WhatsApp</label><input id="n-whatsapp" value="${U().escapeHtml(cfg.whatsapp)}"></div>
        <div><label>Ancho de ticket</label><select id="n-ancho"><option value="58" ${cfg.ticketAncho === "58" ? "selected" : ""}>58mm</option><option value="80" ${cfg.ticketAncho === "80" ? "selected" : ""}>80mm</option><option value="carta" ${cfg.ticketAncho === "carta" ? "selected" : ""}>Carta</option></select></div>
        <div><label>Color principal</label><input id="n-color1" type="color" value="${cfg.colorPrimario}"></div>
        <div><label>Color secundario</label><input id="n-color2" type="color" value="${cfg.colorSecundario}"></div>
      </div>
      <label>Dirección</label><textarea id="n-direccion" rows="2">${U().escapeHtml(cfg.direccion)}</textarea>
      <label>Horario</label><textarea id="n-horario" rows="2">${U().escapeHtml(cfg.horario)}</textarea>
      <label>Mensaje en ticket</label><textarea id="n-mensaje" rows="2">${U().escapeHtml(cfg.mensajeTicket)}</textarea>
      <label>Logo</label><input type="file" id="n-logo" accept="image/*">
      <button class="primary block" id="n-guardar" style="margin-top:14px">Guardar configuración</button>`;
    el.querySelector("#n-guardar").addEventListener("click", async () => {
      const archivo = el.querySelector("#n-logo").files[0];
      let logoFotoId = cfg.logoFotoId;
      if (archivo) logoFotoId = await global.App.Catalog.guardarFoto(archivo);
      await global.App.Settings.actualizar({
        nombre: el.querySelector("#n-nombre").value.trim(),
        telefono: el.querySelector("#n-telefono").value.trim(),
        whatsapp: el.querySelector("#n-whatsapp").value.trim(),
        direccion: el.querySelector("#n-direccion").value.trim(),
        horario: el.querySelector("#n-horario").value.trim(),
        mensajeTicket: el.querySelector("#n-mensaje").value.trim(),
        ticketAncho: el.querySelector("#n-ancho").value,
        colorPrimario: el.querySelector("#n-color1").value,
        colorSecundario: el.querySelector("#n-color2").value,
        logoFotoId,
      });
      U().toast("Configuración guardada", "success");
      global.App.UI.refreshChrome();
    });
  }

  async function renderUsuarios(el) {
    const usuarios = await Auth().listarUsuarios();
    el.innerHTML = `<div class="list">${usuarios.map((u) => `
      <div class="list-item">
        <div class="avatar" style="width:40px;height:40px;border-radius:50%;background:var(--color-primary-dark);color:#fff;display:flex;align-items:center;justify-content:center">${u.avatar || u.nombre[0]}</div>
        <div class="item-main"><div class="item-title">${U().escapeHtml(u.nombre)}</div><div class="item-sub">${u.rol === "dueno" ? "Dueño/a" : "Trabajadora"}</div></div>
      </div>`).join("")}</div>
      <p class="text-soft" style="font-size:12px;margin-top:10px">BEBITOS opera con estos dos usuarios fijos. Cada quien puede cambiar su propio nombre, avatar y PIN desde "Mi perfil".</p>`;
  }

  function renderRespaldo(el) {
    el.innerHTML = `
      <div class="card">
        <div class="section-title mt-0">Exportar respaldo</div>
        <p class="text-soft" style="font-size:13px">Descarga un archivo JSON con todos los datos del negocio.</p>
        <button class="secondary block" id="bk-exportar">Exportar respaldo (JSON)</button>
      </div>
      <div class="card" style="margin-top:12px">
        <div class="section-title mt-0">Restaurar respaldo</div>
        <p class="text-soft" style="font-size:13px">Reemplaza TODA la información actual por la del archivo. Esta acción no se puede deshacer.</p>
        <input type="file" id="bk-archivo" accept="application/json">
        <button class="danger block" id="bk-restaurar" style="margin-top:10px">Restaurar respaldo</button>
      </div>`;
    el.querySelector("#bk-exportar").addEventListener("click", async () => {
      const json = await global.App.Backup.exportar();
      global.App.Backup.descargar(json);
      U().toast("Respaldo descargado", "success");
    });
    el.querySelector("#bk-restaurar").addEventListener("click", async () => {
      const archivo = el.querySelector("#bk-archivo").files[0];
      if (!archivo) { U().toast("Selecciona un archivo de respaldo", "error"); return; }
      let json;
      try { json = JSON.parse(await archivo.text()); } catch (e) { U().toast("El archivo no es un JSON válido.", "error"); return; }
      const validacion = global.App.Backup.validarEstructura(json);
      if (!validacion.ok) { U().toast(validacion.error, "error"); return; }
      const ok = await U().confirmDialog({ title: "Restaurar respaldo", message: `Se reemplazará toda la información actual con el respaldo del ${U().fechaHora(json.exportedAt)}.`, danger: true, requireText: "RESTAURAR" });
      if (!ok) return;
      try {
        await global.App.Backup.restaurar(json);
        U().toast("Respaldo restaurado. Recargando...", "success");
        setTimeout(() => location.reload(), 1200);
      } catch (err) { U().toast(err.message, "error"); }
    });
  }

  async function renderAuditoria(el) {
    const registros = (await global.App.Audit.listar()).slice(0, 200);
    el.innerHTML = `
      <div class="table-scroll"><table class="simple-table">
        <tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Entidad</th></tr>
        ${registros.map((r) => `<tr><td>${U().fechaHora(r.fecha)}</td><td>${U().escapeHtml(r.usuarioNombre)}</td><td>${r.accion}</td><td>${r.entidad} ${r.entidadId ?? ""}</td></tr>`).join("") || `<tr><td colspan="4">Sin registros</td></tr>`}
      </table></div>`;
  }

  global.App = global.App || {};
  global.App.UI.registerScreen("configuracion", { title: "Configuración", render });
})(window);
