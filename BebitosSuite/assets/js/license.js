/* ==========================================================================
   App.LicenseManager — verificación de licencia (Fase 14).

   Separación real generación/verificación:
   - La llave PRIVADA de firma (ECDSA P-256) vive ÚNICAMENTE en
     license-generator.html, que nunca se entrega a BEBITOS.
   - Aquí sólo existe la llave PÚBLICA, suficiente para verificar una firma
     pero inútil para fabricar una licencia nueva.

   Formato de "clave de licencia" (string que genera license-generator.html
   y pega el dueño de BEBITOS en la pantalla de activación):

     <payload_base64url>.<firma_base64url>

   payload (JSON, antes de codificar) = {
     licenseId, businessName, deviceId, licenseType,
     activationDate, expirationDate, status
   }
   ========================================================================== */
(function (global) {
  "use strict";
  const DB = () => global.App.Database;
  const U = () => global.App.Util;

  // Llave pública ECDSA P-256 (par generado fuera de banda; la privada NO
  // está en este archivo). Sólo permite VERIFICAR firmas, no crearlas.
  const PUBLIC_JWK = {
    key_ops: ["verify"],
    ext: true,
    kty: "EC",
    x: "I05_O9lowGtzL7CbhSPYuVxtHoA1BviSp65Nfhz-oe0",
    y: "RE9lDm5-7m61SOin_TLIbTjmnBsdv-0Vdx1Mzqf_Fjc",
    crv: "P-256",
  };

  let publicKeyPromise = null;
  function publicKey() {
    if (!publicKeyPromise) {
      publicKeyPromise = crypto.subtle.importKey(
        "jwk", PUBLIC_JWK, { name: "ECDSA", namedCurve: "P-256" }, true, ["verify"]
      );
    }
    return publicKeyPromise;
  }

  function b64urlToBuf(b64url) {
    const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(b64url.length / 4) * 4, "=");
    const bin = atob(b64);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return buf.buffer;
  }

  function textToBuf(text) { return new TextEncoder().encode(text); }

  /** Verifica la cadena de licencia; retorna el payload si la firma es
   * válida, o null si es inválida/corrupta. No revisa vigencia aquí. */
  async function verificarFirma(licenseKeyString) {
    try {
      const [payloadB64, sigB64] = String(licenseKeyString).trim().split(".");
      if (!payloadB64 || !sigB64) return null;
      const payloadJson = new TextDecoder().decode(b64urlToBuf(payloadB64));
      const payload = JSON.parse(payloadJson);
      const key = await publicKey();
      const valido = await crypto.subtle.verify(
        { name: "ECDSA", hash: "SHA-256" },
        key,
        b64urlToBuf(sigB64),
        textToBuf(payloadB64)
      );
      return valido ? payload : null;
    } catch (e) {
      return null;
    }
  }

  /** Activa el software con una clave de licencia pegada por el usuario. */
  async function activar(licenseKeyString, negocioNombre) {
    const payload = await verificarFirma(licenseKeyString);
    if (!payload) return { ok: false, error: "Clave de licencia inválida o dañada." };
    const miDeviceId = U().deviceId();
    if (payload.deviceId && payload.deviceId !== miDeviceId) {
      return { ok: false, error: "Esta licencia fue generada para otro dispositivo." };
    }
    const registro = {
      id: "actual",
      licenseId: payload.licenseId,
      businessName: negocioNombre || payload.businessName,
      deviceId: payload.deviceId,
      licenseType: payload.licenseType,
      activationDate: payload.activationDate,
      expirationDate: payload.expirationDate,
      statusEmbebido: payload.status,
      rawKey: licenseKeyString,
    };
    await DB().put("licencia", registro);
    await global.App.Audit.registrar("licencia.activada", "licencia", payload.licenseId, { tipo: payload.licenseType });
    return { ok: true, registro };
  }

  /** Calcula el estado real de la licencia guardada localmente, sin depender
   * de red: invalida / no_existe / bloqueada / vencida / activa. */
  async function estadoActual() {
    const reg = await DB().get("licencia", "actual");
    if (!reg) return { status: "no_existe" };
    const miDeviceId = U().deviceId();
    if (reg.deviceId && reg.deviceId !== miDeviceId) return { status: "invalida", registro: reg };
    if (reg.statusEmbebido === "bloqueada") return { status: "bloqueada", registro: reg };
    if (reg.licenseType !== "permanente" && reg.expirationDate) {
      if (new Date(reg.expirationDate).getTime() < Date.now()) return { status: "vencida", registro: reg };
    }
    return { status: "activa", registro: reg };
  }

  function deviceId() { return U().deviceId(); }

  global.App = global.App || {};
  global.App.LicenseManager = { verificarFirma, activar, estadoActual, deviceId };
})(window);
