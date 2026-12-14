// Falso de «Iniciar sesión con Google» (accounts.google.com/gsi/client) para las pruebas.
// Pinta un botón y deja que la prueba simule la respuesta de Google con window.__gsiResponder('token').
(() => {
  let alResponder = null;
  window.__gsiCargado = (window.__gsiCargado || 0) + 1;
  window.google = { accounts: { id: {
    initialize(o) { alResponder = o.callback; window.__gsiClientId = o.client_id; },
    renderButton(el) { const b = document.createElement('button'); b.type = 'button'; b.id = 'gsiBtn'; b.textContent = 'Continuar con Google'; el.replaceChildren(b); },
  } } };
  window.__gsiResponder = credential => alResponder && alResponder({ credential });
})();
