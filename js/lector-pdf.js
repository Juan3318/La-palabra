/* lector-pdf.js — Lee el PDF mensual de archimadrid y lo convierte en días, misas y lecturas.
   Se carga en el orden indicado en index.html; todos los ficheros comparten las mismas variables. */
'use strict';

/* Lector del PDF mensual de lecturas de archimadrid.
   Convierte el texto posicionado de pdf.js en días > misas > secciones. */
const LM = (() => {
  const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const DIA_RE = /^(LUNES|MARTES|MI[ÉE]RCOLES|JUEVES|VIERNES|S[ÁA]BADO|DOMINGO),\s+(\d{1,2})\s+DE\s+([A-ZÁÉÍÓÚ]+)\s+DE\s+(\d{4})(.*)$/;
  const NOMBRES = {
    'PRIMERA LECTURA': 'Primera lectura',
    'SALMO RESPONSORIAL': 'Salmo responsorial',
    'SEGUNDA LECTURA': 'Segunda lectura',
    'ACLAMACIÓN ANTES DEL EVANGELIO': 'Aclamación',
    'EVANGELIO': 'Evangelio',
    'SECUENCIA': 'Secuencia'
  };

  async function extract(doc) {
    const pages = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const pg = await doc.getPage(p);
      const H = pg.view[3] - pg.view[1];
      const tc = await pg.getTextContent();
      const items = tc.items.filter(i => i.str && i.str.trim()).map(i => ({
        str: i.str, x: i.transform[4], y: i.transform[5], w: i.width,
        size: Math.round(Math.hypot(i.transform[0], i.transform[1])), font: i.fontName
      }));
      pages.push({ H, items });
    }
    return pages;
  }

  function toLines(pages) {
    const out = [];
    for (const { H, items } of pages) {
      const cnt = {};
      for (const i of items) if (i.size === 12) cnt[i.font] = (cnt[i.font] || 0) + i.str.length;
      const regular = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
      const rows = new Map();
      for (const i of items) {
        if (i.y > H - 65 || i.y < 35) continue;
        const k = Math.round(i.y / 2);
        if (!rows.has(k)) rows.set(k, []);
        rows.get(k).push(i);
      }
      const keys = [...rows.keys()].sort((a, b) => b - a);
      for (const k of keys) {
        const its = rows.get(k).sort((a, b) => a.x - b.x);
        let text = '', end = null;
        for (const i of its) {
          if (end !== null && i.x - end > 1.5 && !text.endsWith(' ')) text += ' ';
          text += i.str; end = i.x + i.w;
        }
        const main = its.reduce((a, b) => (b.str.length > a.str.length ? b : a));
        out.push({ text: text.replace(/\s+/g, ' ').trim(), size: main.size,
          bold: main.size === 12 && main.font !== regular, x: its[0].x, right: end });
      }
    }
    return out.filter(l => l.text);
  }

  function isHeading(l) {
    return l.size <= 8 && l.text === l.text.toUpperCase() && /[A-ZÁÉÍÓÚ]/.test(l.text) && !DIA_RE.test(l.text);
  }

  function parse(pages) {
    const lines = toLines(pages);
    const maxRight = Math.max(...lines.filter(l => l.size === 12).map(l => l.right));
    const minX = Math.min(...lines.map(l => l.x));
    const days = [];
    let mass = null, sec = null;
    const closeSec = () => { if (sec && mass) mass.sections.push(finishSection(sec, maxRight, minX)); sec = null; };
    for (const l of lines) {
      const m = l.text.match(DIA_RE);
      if (m && l.size <= 9) {
        closeSec();
        const mes = MESES.indexOf(m[3].toLowerCase()) + 1;
        const iso = `${m[4]}-${String(mes).padStart(2, '0')}-${String(m[2]).padStart(2, '0')}`;
        let day = days.find(d => d.date === iso);
        if (!day) { day = { date: iso, masses: [] }; days.push(day); }
        mass = { variant: m[5].replace(/^\s*·\s*/, '').trim(), celebration: '', season: '', sections: [] };
        day.masses.push(mass);
        continue;
      }
      if (!mass) continue;
      if (!sec && !mass.sections.length && l.size >= 13) { mass.celebration += (mass.celebration ? ' ' : '') + l.text; continue; }
      if (!sec && !mass.sections.length && l.size === 9) { mass.season = l.text; continue; }
      const altM = l.text.match(/^(o bien|forma (más )?breve|lectura (más )?breve|más breve)\s*:?$/i);
      if (altM && sec && sec.alt && !sec.lines.length) { if (/breve/i.test(altM[1])) sec.alt = 'breve'; continue; }
      if (altM && (sec || mass.sections.length)) {
        const prevName = sec ? sec.name : mass.sections[mass.sections.length - 1].name;
        closeSec();
        sec = { name: prevName, refHint: '', lines: [], alt: /breve/i.test(altM[1]) ? 'breve' : 'obien' };
        continue;
      }
      if (isHeading(l)) {
        closeSec();
        let name = NOMBRES[l.text];
        let refHint = '';
        if (!name) {
          if (/\d/.test(l.text)) { name = 'Salmo responsorial'; refHint = l.text; }
          else name = l.text.charAt(0) + l.text.slice(1).toLowerCase();
        }
        sec = { name, refHint, lines: [] };
        continue;
      }
      if (sec) sec.lines.push(l);
    }
    closeSec();
    separarMisas(days);
    for (const d of days) for (const ms of d.masses) {
      ms.sections.forEach((s, k) => {
        if (!s.guessed) return;
        const next = ms.sections[k + 1];
        if (/^aleluya/i.test(s.antiphon) || (next && next.name === 'Evangelio')) s.name = 'Aclamación';
        delete s.guessed;
      });
      ms.color = colorFor(ms);
      ms.cycle = (ms.season.match(/Ciclo\s+([ABC])/) || [])[1] || '';
    }
    return days;
  }

  /* Algunos días traen una segunda misa detrás de un letrero («OTRA MISA DE ESTE DÍA: SAN ILDEFONSO, OBISPO», 23 ene 2027),
     que se colaba en el Evangelio. Aquí se separa. También se aplica a los meses ya guardados en el móvil, que no se vuelven a leer. */
  const OTRA_MISA = /\s*OTRA MISA DE ESTE DÍA:\s*(.+)$/;
  function separarMisas(days) {
    for (const d of days) for (let k = 0; k < d.masses.length; k++) {
      const ms = d.masses[k], corte = ms.sections.findIndex(s => s.kind === 'prose' && s.body.some(t => OTRA_MISA.test(t)));
      if (corte < 0 || corte === ms.sections.length - 1) continue;
      const s = ms.sections[corte], en = s.body.findIndex(t => OTRA_MISA.test(t)), nombre = s.body[en].match(OTRA_MISA)[1].trim();
      s.body = [...s.body.slice(0, en), s.body[en].replace(OTRA_MISA, '')].filter(Boolean);
      // El nombre viene en mayúsculas; si la misa del día ya lo dice («… San Ildefonso, obispo, memoria»), se toma de ahí.
      const igual = ms.celebration.split(/\.\s+/).find(t => t.toUpperCase().startsWith(nombre));
      const celebration = igual || nombre.toLowerCase().replace(/^[^,]+/, x => x.replace(/[a-záéíóúñü]+/g, (w, i) => i && /^(de|del|la|las|el|los|y|e)$/.test(w) ? w : w[0].toUpperCase() + w.slice(1)));
      d.masses.splice(k + 1, 0, { ...ms, celebration, sections: ms.sections.splice(corte + 1) });
    }
    return days;
  }

  function finishSection(sec, maxRight, minX) {
    const kind = /Salmo|Aclamación|Secuencia/.test(sec.name) ? 'verse' : 'prose';
    const s = { name: sec.name, kind, title: '', ref: '', antiphon: '', body: [] };
    if (sec.refHint) s.guessed = true;
    if (sec.alt) s.alt = sec.alt;
    if (!sec.alt && !sec.refHint && !NOMBRES[sec.name.toUpperCase()] && !/^(Primera|Segunda) lectura|Salmo|Aclamación|Evangelio|Secuencia$/.test(sec.name)) s.unknown = true;
    const ls = sec.lines;
    let i = 0;
    const titles = [];
    while (i < ls.length && ls[i].size === 11) titles.push(ls[i++].text);
    s.title = titles.join(' ');
    const refs = [];
    while (i < ls.length && ls[i].bold && !/^R\.?\s/.test(ls[i].text)) refs.push(ls[i++].text);
    s.ref = refs.join(' ');
    if (kind === 'verse' && !s.ref && s.title && /\d/.test(s.title)) { s.ref = s.title; s.title = ''; }
    if (!s.ref && sec.refHint) s.ref = sec.refHint;
    if (i < ls.length && /^R\.?\s/.test(ls[i].text)) {
      const a = [ls[i++].text];
      while (i < ls.length && ls[i].bold) a.push(ls[i++].text);
      s.antiphon = a.join(' ').replace(/^R\.?\s*/, '');
    }
    const body = ls.slice(i).map(l => l.text);
    if (kind === 'prose') {
      const paras = [];
      let cur = '';
      const rest = ls.slice(i);
      rest.forEach((l, k) => {
        cur += (cur ? ' ' : '') + l.text;
        const next = rest[k + 1];
        const avg = (l.right - l.x) / Math.max(l.text.length, 1);
        const nextWord = next ? next.text.split(' ')[0].length + 1 : 0;
        const fits = l.right + nextWord * avg < maxRight - 1;
        const lower = next && /^[a-záéíóúñü]/.test(next.text);
        if (!next || (fits && !lower)) { paras.push(cur); cur = ''; }
      });
      if (cur) paras.push(cur);
      s.body = paras;
    } else {
      const stanzas = [];
      let cur = [];
      body.forEach(t => {
        const endR = /\sR\.?$/.test(t);
        cur.push(t.replace(/\s*R\.?$/, ''));
        if (endR) { stanzas.push(cur); cur = []; }
      });
      if (cur.length) stanzas.push(cur);
      s.body = stanzas;
    }
    return s;
  }

  function colorFor(ms) {
    const c = ms.celebration, low = c.toLowerCase(), season = ms.season.toLowerCase();
    // En España, la Inmaculada tiene el privilegio de usar el azul celeste
    if (/inmaculada/.test(low)) return 'azul';
    const parts = c.split(/\.\s+/);
    const saint = parts.length > 1 ? parts.slice(1).join('. ') : (/^(lunes|martes|miércoles|jueves|viernes|sábado|domingo) de la/i.test(c) ? '' : c);
    const sl = saint.toLowerCase();
    if (/difuntos/.test(low)) return 'morado';
    if (/pentecost|pasión|viernes santo|santa cruz|inocentes/.test(low)) return 'rojo';
    if (sl && !/feria$/.test(sl)) {
      if (/mártir|martir/.test(sl)) return 'rojo';
      // Calendario litúrgico de la Conferencia Episcopal 2026-2027: estas fiestas de apóstoles van de blanco; los evangelistas, de rojo
      if (/conversión de san pablo|cátedra de san pedro|dedicación/.test(sl)) return 'blanco';
      if (/apóstol|evangelista/.test(sl) && !/juan/.test(sl)) return 'rojo';
      if (/memoria libre/.test(sl) && /adviento|cuaresma/.test(season)) return seasonColor(season, c);
      return 'blanco';
    }
    return seasonColor(season, c);
  }
  function seasonColor(season, c) {
    if (/adviento/.test(season)) return /3ª semana de adviento/i.test(c) && /^domingo/i.test(c) ? 'rosa' : 'morado';
    if (/cuaresma/.test(season)) return /4ª semana de cuaresma/i.test(c) && /^domingo/i.test(c) ? 'rosa' : 'morado';
    if (/semana santa/.test(season)) return /ramos/i.test(c) ? 'rojo' : 'morado';
    if (/navidad|pascua/.test(season)) return 'blanco';
    return 'verde';
  }

  // Cuatro palabras seguidas en mayúsculas no son texto de una lectura: es un letrero que el lector no ha entendido
  const LETRERO = /(?:[A-ZÁÉÍÓÚÑ]{2,}[ ,.:;]+){3}[A-ZÁÉÍÓÚÑ]{2,}/;
  function check(days) {
    const warn = [];
    if (!days.length) return ['No se ha reconocido ningún día: el PDF tiene un formato distinto.'];
    const [y, m] = days[0].date.split('-').map(Number);
    const n = new Date(y, m, 0).getDate();
    const have = new Set(days.map(d => d.date));
    const miss = [];
    for (let i = 1; i <= n; i++) { const k = `${y}-${String(m).padStart(2, '0')}-${String(i).padStart(2, '0')}`; if (!have.has(k)) miss.push(i); }
    if (miss.length) warn.push(`Faltan días: ${miss.join(', ')}.`);
    for (const d of days) d.masses.forEach((ms, k) => {
      const dn = Number(d.date.slice(8)) + (d.masses.length > 1 ? ` (misa ${k + 1})` : '');
      const names = ms.sections.map(s => s.name);
      if (!names.includes('Evangelio')) warn.push(`Día ${dn}: no encuentro el Evangelio.`);
      if (!names.includes('Primera lectura')) warn.push(`Día ${dn}: no encuentro la primera lectura.`);
      ms.sections.forEach(s => {
        if (s.unknown) warn.push(`Día ${dn}: sección no reconocida «${s.name}».`);
        else if (LETRERO.test(s.body.flat().join('\n'))) warn.push(`Día ${dn}: ha quedado un letrero dentro de «${s.name}».`);
        else if (!s.body.length && s.name !== 'Aclamación') warn.push(`Día ${dn}: «${s.name}» está vacía.`);
      });
    });
    return warn;
  }

  return { extract, parse, toLines, check, colorFor, separarMisas };
})();
