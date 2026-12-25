/* app.js — Arranque: service worker, aviso de instalación y puesta en marcha.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

/* ---------- app instalable (PWA) ---------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e));
// Pide al navegador que no borre los meses guardados aunque falte espacio.
navigator.storage?.persist?.().catch(() => {});
// La dirección antigua ya no se mantiene: allí se avisa de la mudanza y no se invita a instalarla
const DIRECCION_ANTIGUA = location.hostname === 'juan3318.github.io';
if (DIRECCION_ANTIGUA) $('#mudanza').classList.remove('hidden');
(() => {
  if (DIRECCION_ANTIGUA) return;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let dismissed = false; try { dismissed = localStorage.getItem('pl-install-x') === '1'; } catch {}
  if (standalone || dismissed) return;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const box = $('#install'), txt = $('#installT'), btn = $('#installBtn');
  $('#installX').addEventListener('click', () => { box.classList.add('hidden'); try { localStorage.setItem('pl-install-x', '1'); } catch {} });
  if (ios) { txt.textContent = 'En Safari, pulsa Compartir y luego «Añadir a pantalla de inicio».'; box.classList.remove('hidden'); }
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    txt.textContent = 'Tendrás su icono en la pantalla de inicio y funcionará sin conexión.';
    btn.classList.remove('hidden'); box.classList.remove('hidden');
    btn.onclick = async () => { e.prompt(); await e.userChoice.catch(() => {}); box.classList.add('hidden'); };
  });
  addEventListener('appinstalled', () => box.classList.add('hidden'));
})();

contarVisita();
boot().catch(e => { console.error(e); render(); }).finally(() => { if (typeof avisoAlArrancar === 'function') avisoAlArrancar(); });
// ¿Se ha abierto con un enlace de «Mis eventos»? Entonces, la hoja para recibirlos
{ const r = eventosDelEnlace(); if (r) abrirRecepcion(r, enApp() ? 'app' : 'navegador'); }
