/* intenciones-ui.js — Pantallas de «Mis intenciones»: la fila del bloque «Orar», la hoja con
   «Pido por» y «Doy gracias por», y la animación de gratitud que se usa en toda la app.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

const ICONO_INTENCIONES = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';

/* Fila del bloque «Orar» de la portada */
function filaIntenciones() {
  const b = elx('button', 'orar-intenciones');
  const ic = elx('span', 'orar-rosario-i'); ic.innerHTML = ICONO_INTENCIONES;
  const tx = elx('span'); tx.append(elx('b', null, 'Mis intenciones'), elx('small', null, pidoPor().length || doyGracias().length ? `Pides por ${pidoPor().length} · Das gracias por ${doyGracias().length}` : 'Apunta por quién quieres rezar'));
  b.append(ic, tx, elx('span', 'orar-rosario-flecha', '›'));
  b.firstChild.setAttribute('aria-hidden', 'true'); b.lastChild.setAttribute('aria-hidden', 'true');
  b.addEventListener('click', abrirIntenciones);
  return b;
}

/* Gratitud: brillo, «Gracias, Señor» y chispas doradas que suben (sin chispas si se pide menos movimiento) */
const menosMovimiento = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
function animarGracias(el) {
  if (!el || el.classList.contains('brilla')) return;
  el.classList.add('brilla');
  const txt = elx('span', 'gracias-txt', 'Gracias, Señor'); txt.setAttribute('aria-hidden', 'true'); el.append(txt);
  if (!menosMovimiento()) {
    for (let k = 0; k < 6; k++) {
      const c = elx('span', 'chispa'); c.setAttribute('aria-hidden', 'true');
      c.style.left = (25 + k * 11) + '%'; c.style.setProperty('--dx', ((k % 3) - 1) * 8 + 'px'); c.style.animationDelay = (k * 0.06) + 's';
      el.append(c);
    }
  }
  try { navigator.vibrate?.([15, 60, 15]); } catch {}
  setTimeout(() => { el.classList.remove('brilla'); el.querySelectorAll('.gracias-txt,.chispa').forEach(x => x.remove()); }, 1800);
}

/* La hoja */
const inDlg = $('#intenciones');
function pintarIntenciones(recien) {
  const pido = $('#inPido'), gr = $('#inGracias'); pido.innerHTML = ''; gr.innerHTML = '';
  pidoPor().forEach(i => {
    const li = elx('li'), tx = elx('div', 'in-tx'); tx.append(elx('b', null, i.n)); if (i.m) tx.append(elx('small', null, i.m));
    if (i.av) tx.append(elx('small', 'in-avisado', 'Sabe que le tienes presente'));   // se le avisó con «Te tengo presente»
    const g = elx('button', 'in-dar', 'Dar gracias'); g.type = 'button'; g.setAttribute('aria-label', 'Dar gracias por ' + i.n);
    g.addEventListener('click', () => { const c = claveIntencion(i); if (agradecerIntencion(c)) { contar('intencion-gracias'); pintarIntenciones(c); } });
    li.append(tx, g, botonQuitar(i, false)); pido.append(li);
  });
  if (!pido.children.length) pido.append(elx('li', 'in-vacio', 'Añade a alguien por quien quieras rezar: un enfermo, un amigo que busca trabajo, alguien que lo está pasando mal.'));
  const agr = doyGracias().sort((a, b) => b.g.localeCompare(a.g));
  agr.forEach(i => {
    const li = elx('li'), tx = elx('div', 'in-tx'); tx.append(elx('b', null, i.n), elx('small', null, (i.m ? i.m + ' · ' : '') + 'desde el ' + Number(i.g.slice(8)) + ' de ' + MESES[Number(i.g.slice(5, 7)) - 1]));
    li.append(tx, botonQuitar(i, true)); gr.append(li);
    if (recien && claveIntencion(i) === recien) requestAnimationFrame(() => animarGracias(li));
  });
  $('#inGraciasH').classList.toggle('hidden', !agr.length); gr.classList.toggle('hidden', !agr.length); $('#inGraciasNota').classList.toggle('hidden', !agr.length);
}
function botonQuitar(i, agradecida) {
  const x = elx('button', 'in-quitar', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Quitar a ' + i.n);
  x.addEventListener('click', () => { quitarIntencion(claveIntencion(i), agradecida); pintarIntenciones(); });
  return x;
}
function abrirIntenciones() { pintarIntenciones(); pintarFamiliaIntencion(); inDlg.showModal(); }

/* «Te tengo presente» (La capilla): solo para quien forma parte. Se avisa a la persona elegida de que
   alguien la tiene presente; el motivo y el texto de la intención nunca salen del móvil. */
let inFamilia = [];
function pintarFamiliaIntencion() {
  const caja = $('#inFam'); if (!caja) return;
  caja.hidden = true; $('#inPresente').checked = false; $('#inPresenteFila').hidden = true;
  const sel = $('#inFamQuien'); sel.value = '';
  if (typeof capillaActiva !== 'function' || !capillaActiva() || localStorage.getItem('pl-capilla-estado') !== 'miembro') return;
  api('/api/familia').then(r => {
    if (r.estado !== 200 || !r.datos.length) return;
    inFamilia = r.datos;
    sel.replaceChildren(sel.options[0], ...inFamilia.map(f => { const o = document.createElement('option'); o.value = f.id; o.textContent = f.nombre; return o; }));
    const yo = typeof cap !== 'undefined' && cap.persona && cap.persona.nombre; if (yo) $('#inYo').textContent = yo;
    caja.hidden = false;
  }).catch(() => {});
}
$('#inFamQuien').addEventListener('change', () => {
  const f = inFamilia.find(x => String(x.id) === $('#inFamQuien').value);
  $('#inPresenteFila').hidden = !f; if (!f) $('#inPresente').checked = false;
  if (f && !$('#inN').value.trim()) $('#inN').value = f.nombre.slice(0, 40);
});

$('#inX').addEventListener('click', () => inDlg.close());
inDlg.addEventListener('close', () => { msg(''); if (typeof repintarDia === 'function') repintarDia(); });
$('#inForm').addEventListener('submit', e => {
  e.preventDefault();
  const n = $('#inN'), m = $('#inM');
  if (!n.value.trim()) { n.focus(); return; }
  const clave = claveIntencion({ n: n.value.trim().slice(0, 40), m: m.value.trim().slice(0, 60) });
  if (!anadirIntencion(n.value, m.value)) { msg('Ya la tienes en la lista.', true); return; }
  const quien = Number($('#inFamQuien').value) || 0, avisar = quien && $('#inPresente').checked;
  if (quien) { const l = misIntenciones(), i = l.find(x => !x.g && claveIntencion(x) === clave); if (i) { i.p = quien; guardarIntenciones(l); } }
  if (avisar) {
    // Solo viaja a quién: ni el nombre que escribiste ni el motivo.
    api('/api/presente', { metodo: 'POST', cuerpo: { a: quien } })
      .then(r => {
        if (r.estado === 204) {
          contar('capilla-presente');
          const l = misIntenciones(), i = l.find(x => !x.g && claveIntencion(x) === clave);
          if (i) { i.av = 1; guardarIntenciones(l); pintarIntenciones(); }
        }
        return r;
      })
      .then(r => msg(r.estado === 204 ? 'Le llegará que le tienes presente.' : 'Guardada. No se ha podido avisar ahora.', r.estado !== 204))
      .catch(() => msg('Guardada. No se ha podido avisar ahora.', true));
  }
  contar('intencion-nueva'); n.value = m.value = ''; pintarIntenciones(); pintarFamiliaIntencion(); n.focus();
});
