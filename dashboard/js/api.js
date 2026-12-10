/* Cliente de la API REST de SmartPanel Server.
   - Token: lo entrega la app Android (SmartPanelNative.getToken) o, para probar en un
     navegador, el parámetro ?token=... (se guarda en localStorage).
   - Caché local: cada respuesta válida se guarda; si el servidor no responde se usa
     el último dato recibido y la interfaz indica su antigüedad. */
(function (SP) {
  "use strict";

  var LS_TOKEN = "sp.token";
  var LS_CACHE = "sp.cache.";

  function native() { return window.SmartPanelNative || null; }

  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* almacenamiento lleno o desactivado */ } }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  function token() {
    var n = native();
    if (n && n.getToken) { var t = n.getToken(); if (t) return t; }
    var m = /[?&]token=([^&#]+)/.exec(location.search);
    if (m) { store(LS_TOKEN, decodeURIComponent(m[1])); }
    return load(LS_TOKEN) || "";
  }

  function requestError(message, kind) {
    var error = new Error(message);
    error.kind = kind;
    return error;
  }

  function request(path, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", path, true);
      xhr.timeout = timeoutMs || 15000;
      xhr.setRequestHeader("Authorization", "Bearer " + token());
      xhr.onload = function () {
        if (xhr.status >= 200 && xhr.status < 300) {
          try { resolve(JSON.parse(xhr.responseText)); } catch (e) { reject(requestError("Respuesta no válida", "response")); }
        } else if (xhr.status === 401) {
          reject(requestError("Código de acceso incorrecto", "access"));
        } else if (xhr.status === 403) {
          reject(requestError("Acceso denegado desde esta red", "access"));
        } else {
          reject(requestError("Error del servidor (" + xhr.status + ")", "response"));
        }
      };
      xhr.onerror = function () { reject(requestError("Servidor no disponible", "transport")); };
      xhr.ontimeout = function () { reject(requestError("El servidor no responde", "transport")); };
      xhr.send();
    });
  }

  /**
   * Pide un endpoint y devuelve {data, updatedAt, stale, error, offline}.
   * Nunca rechaza si existe un dato previo en caché.
   */
  function get(name) {
    return request("api/" + name).then(function (res) {
      if (res && res.data) {
        store(LS_CACHE + name, JSON.stringify({ t: res.updated_at, d: res.data }));
      }
      return { data: res.data, updatedAt: res.updated_at, stale: !!res.stale, error: res.error, offline: false };
    }, function (err) {
      var raw = load(LS_CACHE + name);
      if (raw) {
        try {
          var c = JSON.parse(raw);
          if (c && c.d) return { data: c.d, updatedAt: c.t, stale: true, error: err.message,
            offline: err.kind === "transport", errorKind: err.kind };
        } catch (e) { /* caché legible o error original */ }
      }
      throw err;
    });
  }

  SP.api = { get: get, token: token, native: native, ping: function () { return request("api/ping", 3500); }, googleAgenda: function () { return request("api/agenda/google", 5000); } };
})(window.SP = window.SP || {});
