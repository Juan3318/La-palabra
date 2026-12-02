/* meses.js — Lista de meses cargados y sus avisos.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

function renderMonths() {
  const ul = $('#monthList'); ul.innerHTML = '';
  const nm = Object.keys(state.months).length;
  $('#monthsSum').textContent = `Lecturas cargadas (${nm} ${nm === 1 ? 'mes' : 'meses'})`;
  for (const m of Object.values(state.months).sort((a, b) => a.key < b.key ? 1 : -1)) {
    const [y, mo] = m.key.split('-').map(Number);
    const li = document.createElement('li');
    const s = document.createElement('span'); s.textContent = `${MESES[mo - 1][0].toUpperCase() + MESES[mo - 1].slice(1)} ${y} · ${m.days.length} días`;
    const b = document.createElement('button'); b.textContent = 'Quitar';
    b.addEventListener('click', async () => {
      if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = '¿Seguro? Quitar'; return; }
      if (state.assets && !String(m.id).startsWith('local-')) { try { await state.assets.delete(m.id); } catch (e) { console.warn(e); } }
      await idb.del(m.key); delete state.months[m.key]; state.date = null; render();
    });
    const w = m.warns || [];
    const st = document.createElement('small'); st.className = w.length ? 'mw bad' : 'mw ok';
    st.textContent = w.length ? `${w.length} aviso${w.length > 1 ? 's' : ''}` : 'Revisado: completo';
    const left = document.createElement('div'); left.append(s, document.createElement('br'), st);
    li.append(left, b); ul.append(li);
    if (w.length) {
      const d = document.createElement('details'); d.className = 'mwl';
      const sm = document.createElement('summary'); sm.textContent = 'Ver avisos'; d.append(sm);
      const ol = document.createElement('ul'); w.slice(0, 40).forEach(t => { const it = document.createElement('li'); it.textContent = t; ol.append(it); }); d.append(ol);
      d.append(Object.assign(document.createElement('a'), { className: 'btn', href: avisoHref(), target: '_blank', rel: 'noopener', textContent: 'Avisar a jTrifón por WhatsApp', style: 'text-decoration:none;margin:6px 0 4px' }));
      ul.append(d);
    }
  }
}
