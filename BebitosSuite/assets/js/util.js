/* ==========================================================================
   App.Util — helpers compartidos: formato, imágenes, criptografía, UI feedback.
   ========================================================================== */
(function (global) {
  "use strict";

  function money(n) {
    const v = Number(n) || 0;
    return "$" + v.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fecha(d) {
    const dt = d ? new Date(d) : new Date();
    return dt.toLocaleDateString("es-MX", { year: "numeric", month: "2-digit", day: "2-digit" });
  }

  function fechaHora(d) {
    const dt = d ? new Date(d) : new Date();
    return dt.toLocaleString("es-MX", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  }

  function nowISO() { return new Date().toISOString(); }

  function escapeHtml(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function debounce(fn, wait) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  // ---------- Toasts ----------
  function toast(msg, type) {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      document.body.appendChild(container);
    }
    const el = document.createElement("div");
    el.className = "toast" + (type ? " " + type : "");
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  // ---------- Confirmación fuerte (modal) ----------
  function confirmDialog({ title, message, confirmText, danger, requireText }) {
    return new Promise((resolve) => {
      const overlay = document.createElement("div");
      overlay.className = "modal-overlay";
      overlay.innerHTML = `
        <div class="modal-box" style="max-width:420px">
          <div class="modal-header"><h3>${escapeHtml(title || "Confirmar")}</h3></div>
          <p>${escapeHtml(message || "")}</p>
          ${requireText ? `<label>Escribe "${escapeHtml(requireText)}" para confirmar</label><input id="confirm-text-input">` : ""}
          <div class="actions-row">
            <button class="ghost block" id="confirm-cancel">Cancelar</button>
            <button class="${danger ? "danger" : "primary"} block" id="confirm-ok">${escapeHtml(confirmText || "Confirmar")}</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
      const okBtn = overlay.querySelector("#confirm-ok");
      if (requireText) okBtn.disabled = true;
      const input = overlay.querySelector("#confirm-text-input");
      if (input) {
        input.addEventListener("input", () => {
          okBtn.disabled = input.value.trim() !== requireText;
        });
      }
      overlay.querySelector("#confirm-cancel").onclick = () => { overlay.remove(); resolve(false); };
      okBtn.onclick = () => { overlay.remove(); resolve(true); };
      overlay.addEventListener("click", (e) => { if (e.target === overlay) { overlay.remove(); resolve(false); } });
    });
  }

  function openModal(innerHtml, opts) {
    opts = opts || {};
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.innerHTML = `<div class="modal-box" style="${opts.maxWidth ? "max-width:" + opts.maxWidth : ""}">${innerHtml}</div>`;
    document.body.appendChild(overlay);
    if (!opts.persistent) {
      overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });
    }
    return overlay;
  }

  // ---------- Criptografía (Web Crypto) ----------
  function bufToHex(buf) {
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  function hexToBuf(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    return bytes.buffer;
  }

  async function sha256Hex(text) {
    const enc = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest("SHA-256", enc);
    return bufToHex(digest);
  }

  function randomSalt(len) {
    const arr = new Uint8Array(len || 16);
    crypto.getRandomValues(arr);
    return bufToHex(arr);
  }

  async function hashPin(pin, salt) {
    return sha256Hex(salt + ":" + pin);
  }

  // ---------- Device ID persistente (localStorage) ----------
  function deviceId() {
    let id = localStorage.getItem("bebitos_device_id");
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : randomSalt(16));
      localStorage.setItem("bebitos_device_id", id);
    }
    return id;
  }

  // ---------- Imágenes: redimensionar + comprimir + thumbnail ----------
  function fileToImage(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => { resolve(img); };
      img.onerror = reject;
      img.src = url;
    });
  }

  function resizeToBlob(img, maxSize, quality) {
    const canvas = document.createElement("canvas");
    let { width, height } = img;
    if (width > height && width > maxSize) {
      height = Math.round((height * maxSize) / width);
      width = maxSize;
    } else if (height > maxSize) {
      width = Math.round((width * maxSize) / height);
      height = maxSize;
    }
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(img, 0, 0, width, height);
    return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality || 0.82));
  }

  /** Procesa un archivo de imagen del usuario: genera versión completa
   * (máx 900px) y thumbnail (máx 200px), ambas comprimidas, listas para
   * IndexedDB. Nunca guarda el archivo original sin procesar. */
  async function processImageFile(file) {
    const img = await fileToImage(file);
    const [full, thumb] = await Promise.all([
      resizeToBlob(img, 900, 0.82),
      resizeToBlob(img, 200, 0.75),
    ]);
    URL.revokeObjectURL(img.src);
    return { full, thumb };
  }

  function blobToObjectUrl(blob) {
    if (!blob) return null;
    return URL.createObjectURL(blob);
  }

  // ---------- CSV ----------
  function toCSV(rows, headers) {
    const esc = (v) => {
      const s = v == null ? "" : String(v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [headers.map(esc).join(",")];
    rows.forEach((r) => lines.push(r.map(esc).join(",")));
    return lines.join("\r\n");
  }

  function downloadFile(filename, content, mime) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime || "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  global.App = global.App || {};
  global.App.Util = {
    money, fecha, fechaHora, nowISO, escapeHtml, debounce,
    toast, confirmDialog, openModal,
    sha256Hex, hashPin, randomSalt, bufToHex, hexToBuf, deviceId,
    processImageFile, blobToObjectUrl,
    toCSV, downloadFile,
  };
})(window);
