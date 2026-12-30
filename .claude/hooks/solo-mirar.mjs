// El bloqueo de los agentes que revisan (Juan, A115, 30 dic 2026).
//
// Quien revisa mira, prueba y avisa: no cambia la app ni publica. Claude Code ejecuta este programa
// antes y después de cada orden (.claude/settings.json). Solo actúa si la da uno de los agentes de
// .claude/agents/; a los demás los deja pasar sin mirar.
//
//   - Fuera del ordenador (GitHub, Cloudflare, otras webs): puede leer, nunca enviar.
//   - Dentro: solo puede escribir en la carpeta temporal. Allí hace su copia y la estropea si quiere.
//
// Lo que NO es: una caja fuerte. Lee la orden escrita, así que un programa que escriba por su cuenta
// (por ejemplo, python) puede escaparse. Para eso compara el proyecto antes y después: si ha
// cambiado, se lo dice al agente, y este tiene que contarlo.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const real = p => { try { return fs.realpathSync(p); } catch { return p; } };
const TEMPORALES = [...new Set(['/tmp', '/var/tmp', os.tmpdir()].map(real))];
const dentro = (p, carpeta) => p === carpeta || p.startsWith(carpeta + path.sep);

/** ¿Es uno de los agentes del proyecto? Uno nuevo queda dentro del bloqueo sin hacer nada más. */
export const esAgente = tipo => { try { return !!tipo && fs.readdirSync(path.join(AQUI, '..', 'agents')).includes(`${tipo}.md`); } catch { return false; } };

// ---- Leer la orden -------------------------------------------------------------------------------

/** Parte una orden de terminal en órdenes sueltas: { palabras, salidas (a qué ficheros escribe) }.
 *  Las órdenes metidas dentro de otra, como $(…) o `…`, se guardan aparte, en «internas»;
 *  y los textos de un «<<FIN», en «cuerpos». */
export function partir(texto) {
  const ordenes = [], internas = [], cuerpos = [];
  let palabra = null, palabras = [], salidas = [], esperaSalida = false, aqui = [];
  const cierraPalabra = () => {
    if (palabra === null) return;
    if (esperaSalida) { if (esperaSalida === 'escribe') salidas.push(palabra); esperaSalida = false; } else palabras.push(palabra);
    palabra = null;
  };
  const cierraOrden = () => { cierraPalabra(); if (palabras.length || salidas.length) ordenes.push({ palabras, salidas }); palabras = []; salidas = []; };
  const anade = s => { palabra = (palabra ?? '') + s; };
  // Desde «(», devuelve dónde acaba el paréntesis que le corresponde
  const cierre = i => { let n = 0, c = ''; for (; i < texto.length; i++) { const x = texto[i];
    if (c) { if (x === '\\' && c === '"') i++; else if (x === c) c = ''; } else if (x === '\\') i++; else if (x === "'" || x === '"') c = x;
    else if (x === '(') n++; else if (x === ')' && !--n) return i; } return texto.length; };
  const especial = i => {              // $(…) y `…`: devuelve dónde sigue, o 0 si no lo es
    if (texto[i] === '$' && texto[i + 1] === '(') { const f = cierre(i + 1), d = texto.slice(i + 2, f); if (d[0] !== '(') internas.push(d); anade(`$(${d})`); return f + 1; }
    if (texto[i] === '`') { const f = texto.indexOf('`', i + 1), h = f < 0 ? texto.length : f, d = texto.slice(i + 1, h); internas.push(d); anade(`$(${d})`); return h + 1; }
    return 0;
  };
  for (let i = 0; i < texto.length;) {
    const c = texto[i], sigue = especial(i);
    if (sigue) { i = sigue; continue; }
    if (c === '\\') { if (texto[i + 1] !== '\n') anade(texto[i + 1] ?? ''); i += 2; continue; }
    if (c === "'") { const f = texto.indexOf("'", i + 1), h = f < 0 ? texto.length : f; anade(texto.slice(i + 1, h).replaceAll('$', '\0')); i = h + 1; continue; }   // entre comillas simples, «$» es una letra más
    if (c === '"') {
      anade('');
      for (i++; i < texto.length && texto[i] !== '"';) {
        const s = especial(i);
        if (s) i = s; else if (texto[i] === '\\') { anade(texto[i + 1] ?? ''); i += 2; } else anade(texto[i++]);
      }
      i++; continue;
    }
    if (c === '#' && palabra === null) { while (i < texto.length && texto[i] !== '\n') i++; continue; }
    if (c === '\n') {
      cierraOrden(); i++;
      for (const { fin, expande } of aqui.splice(0)) {               // el texto de un «<<FIN» no son órdenes
        const cuerpo = [];
        while (i < texto.length) { const f = texto.indexOf('\n', i), h = f < 0 ? texto.length : f, l = texto.slice(i, h); i = h + 1; if (l.trim() === fin) break; cuerpo.push(l); }
        cuerpos.push(cuerpo.join('\n'));
        if (expande) for (const m of cuerpo.join('\n').matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)) internas.push(m[1] ?? m[2]);
      }
      continue;
    }
    if (palabras.find(x => !ANTES.has(x)) === '[[' && !palabras.includes(']]') && palabra !== ']]' && '<>()&|'.includes(c)) { anade(c); i++; continue; }   // comparar no es escribir
    if (c === '<' && texto[i + 1] === '<' && texto[i + 2] !== '<') {
      const m = /^<<-?\s*(['"\\]?)([\w.-]+)\1?/.exec(texto.slice(i));
      if (m) { if (/^\d$/.test(palabra ?? '')) palabra = null; aqui.push({ fin: m[2], expande: !m[1] }); i += m[0].length; continue; }
    }
    if (c === '<' || c === '>' || (c === '&' && texto[i + 1] === '>')) {
      if (texto[i + 1] === '(') { const f = cierre(i + 1); internas.push(texto.slice(i + 2, f)); anade('/dev/fd/9'); i = f + 1; continue; }
      if (/^\d+$/.test(palabra ?? '')) palabra = null;               // el 2 de «2>»
      cierraPalabra();
      const m = /^(&>>?|>>|>\||>&|<<<|<>|<&|>|<)/.exec(texto.slice(i))[0];
      i += m.length;
      if ((m === '>&' || m === '<&') && /^\s*(\d+|-)/.test(texto.slice(i))) { i += /^\s*(\d+|-)/.exec(texto.slice(i))[0].length; continue; }   // 2>&1
      esperaSalida = m === '<<<' || m === '<' || m === '<&' ? 'lee' : 'escribe';
      continue;
    }
    if (c === ';' || c === '|' || c === '&') { cierraOrden(); i++; continue; }
    if (c === '(' && texto[i + 1] === '(' && palabra === null && cierre(i + 1) === cierre(i) - 1) { i = cierre(i) + 1; continue; }   // ((cuentas))
    if (c === '(' || c === ')') { cierraOrden(); ordenes.push({ palabras: [c], salidas: [], parentesis: true }); i++; continue; }
    if (/\s/.test(c)) { cierraPalabra(); i++; continue; }
    anade(c); i++;
  }
  cierraOrden();
  return { ordenes, internas, cuerpos };
}

// ---- Qué puede hacer cada orden --------------------------------------------------------------------

// Órdenes de git que solo miran, o que solo traen lo último de GitHub
const GIT_MIRA = new Set(`archive blame cat-file check-ignore cherry count-objects describe diff diff-files diff-index diff-tree fetch for-each-ref
  fsck grep help log ls-files ls-remote ls-tree merge-base merge-tree name-rev range-diff reflog rev-list rev-parse shortlog show show-branch show-ref
  status symbolic-ref var verify-commit version whatchanged --version`.split(/\s+/));
// Órdenes que escriben, y cuáles de sus palabras son lo que cambian
const ultima = a => a.slice(-1), todas = a => a, menosPrimera = a => a.slice(1);
const ESCRIBEN = { rm: todas, rmdir: todas, unlink: todas, mv: todas, touch: todas, mkdir: todas, truncate: todas, tee: todas, shred: todas, cp: ultima, ln: ultima, install: ultima, rsync: ultima,
  chmod: menosPrimera, chown: menosPrimera };
const ANTES = new Set(['env', 'sudo', 'nohup', 'time', 'command', 'exec', 'builtin', 'then', 'do', 'else', 'if', 'elif', 'while', 'until', '!', '{', '}', 'timeout', 'nice', 'stdbuf', 'xargs', 'setsid', 'npx']);
const VALOR_APARTE = { timeout: /^-[sk]$/, xargs: /^-[InPLdEs]$/, nice: /^-n$/, env: /^-[uC]$/, sudo: /^-[ugD]$/, npx: /^(-p|--package)$/, stdbuf: /^-[ioe]$/ };
const CON_VALOR = { timeout: /^\d/, xargs: /^(\d+|\{\}|%)$/, nice: /^-?\d+$/ };

const AFUERA = 'Quien revisa puede leer fuera, pero no enviar ni publicar nada';
const ADENTRO = 'Quien revisa solo puede escribir en la carpeta temporal';

/** Devuelve por qué no se puede dar esta orden, o null si se puede. */
export function motivo(texto, { cwd, proyecto, entorno = process.env, vars = {} }, hondo = 0) {
  if (hondo > 6) return 'La orden tiene demasiadas órdenes dentro de otras: dala por partes.';
  const { ordenes, internas, cuerpos } = partir(texto), vuelta = [];
  vars = { ...vars };
  const abre = s => s.replace(/\$\(\s*mktemp\b[^)]*\)/g, path.join(TEMPORALES[0], 'nueva'))
    .replace(/\$\{?(\w+)\}?/g, (todo, n) => vars[n] ?? entorno[n] ?? todo).replaceAll('\0', '$').replace(/^~(?=\/|$)/, os.homedir());
  // null: no se sabe a qué sitio se refiere
  const sitio = s => {
    let a = abre(s);
    const fijo = /^[^$`]*\//.exec(a)?.[0] ?? '';                       // /tmp/x/$t.log: el nombre no se sabe, pero la carpeta sí
    if (/[$`]/.test(a) && !a.includes('..') && TEMPORALES.some(t => fijo.startsWith(t + '/'))) a = a.replace(/\$\(.*\)|\$\{[^}]*\}|\$\w+/g, 'nombre');
    return /[$`]/.test(a) || (cwd === null && !path.isAbsolute(a)) ? null : path.resolve(cwd ?? '/', a);
  };
  const temporal = p => {
    if (!p) return false;
    let base = p, resto = [];                                       // un enlace en la carpeta temporal puede llevar al proyecto
    while (!fs.existsSync(base) && path.dirname(base) !== base) { resto.unshift(path.basename(base)); base = path.dirname(base); }
    const r = path.join(real(base), ...resto);
    return TEMPORALES.some(t => dentro(r, t) && r !== t) && !(proyecto && dentro(r, real(proyecto)));
  };
  const vale = s => /^\/dev\/(null|stdout|stderr|tty|fd\/\d+)$/.test(abre(s)) || temporal(sitio(s));
  const noEscribe = s => vale(s) ? null : sitio(s) === null ? `${ADENTRO}, y no se sabe dónde está «${abre(s).replace('$LO_QUE_LLEGUE', 'lo que recibe xargs')}»: escribe la ruta entera` : `${ADENTRO}, y «${abre(s)}» está fuera`;
  const revisa = lista => { for (const s of lista) { const m = noEscribe(s); if (m) return m; } return null; };
  const dentroDe = t => motivo(t, { cwd, proyecto, entorno, vars }, hondo + 1);

  for (const t of internas) { const m = dentroDe(t); if (m) return m; }
  for (const { palabras, salidas, parentesis } of ordenes) {
    if (parentesis) { if (palabras[0] === '(') vuelta.push([cwd, { ...vars }]); else if (vuelta.length) [cwd, vars] = vuelta.pop(); continue; }   // al cerrar, la terminal vuelve a donde estaba
    for (const s of salidas) { const m = noEscribe(s); if (m) return m; }
    let p = [...palabras];
    if (['export', 'local', 'declare', 'readonly'].includes(p[0])) p.shift();
    while (p.length) {
      const asigna = /^(\w+)=([\s\S]*)$/.exec(p[0]);
      if (asigna) { vars[asigna[1]] = abre(asigna[2]); p.shift(); continue; }
      const n = path.basename(p[0]);
      if (!ANTES.has(n)) break;
      if (n === 'xargs') p.push('$LO_QUE_LLEGUE');                     // xargs añade al final lo que recibe: no se sabe qué
      p.shift();
      while (p[0]?.startsWith('-') || CON_VALOR[n]?.test(p[0] ?? '')) {
        const opcion = p.shift(), llama = n === 'npx' && /^(?:-\w*c|--call)(?:=([\s\S]*))?$/.exec(opcion);
        if (llama) { const m = dentroDe([llama[1] ?? '', ...p].join(' ').replaceAll('\0', '$')); if (m) return m; p = []; }   // npx -c "orden": lo que sigue es otra orden
        else if (VALOR_APARTE[n]?.test(opcion)) p.shift();
      }
    }
    if (!p.length) continue;
    const orden = path.basename(abre(p[0])).replace(/(?!^)@.*$/, ''), a = p.slice(1).map(abre), sueltas = p.slice(1).filter(x => !x.startsWith('-'));
    const tiene = re => a.some(x => re.test(x)), aqui = cwd !== null && temporal(cwd);

    if (orden === 'for' || orden === 'case' || orden === 'select') { delete vars[p[1]]; continue; }
    if (orden === 'cd' || orden === 'pushd') { cwd = sueltas[0] === undefined ? os.homedir() : sitio(sueltas[0]); continue; }
    if (['bash', 'sh', 'zsh', 'dash', 'eval'].includes(orden)) {
      const i = p.findIndex(x => /^-\w*c$/.test(x)), dicho = orden === 'eval' ? p.slice(1).join(' ') : i > 0 ? p[i + 1] : '';
      const m = dicho && dentroDe(dicho.replaceAll('\0', '$')); if (m) return m;
      if (!dicho && !sueltas.length && !tiene(/^--version$/)) {        // lee las órdenes de otro sitio
        if (!cuerpos.length) return `${orden} recibiría órdenes que no se pueden leer antes: escríbelas directamente`;
        for (const t of cuerpos) { const m = dentroDe(t); if (m) return m; }
      }
    }
    const tras = re => { const i = p.findIndex(x => re.test(x)); return i < 0 ? undefined : p[i + 1] ?? ''; };
    p = p.flatMap(x => /^--(target-directory|output|output-document|output-dir|directory|directory-prefix)=/.test(x) ? [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)] : orden === 'curl' && /^-[sSfLkgGvNJ46]*o./.test(x) ? ['-o', x.slice(x.indexOf('o') + 1)] : /^(cp|mv|ln|install)$/.test(orden) && /^-t./.test(x) ? ['-t', x.slice(2)] : orden === 'wget' && /^-O./.test(x) ? ['-O', x.slice(2)] : [x]);   // el valor que sigue a una opción
    if (ESCRIBEN[orden]) { const t = /^(cp|mv|ln|install)$/.test(orden) ? tras(/^(-t|--target-directory)$/) : undefined, m = revisa(t === undefined ? ESCRIBEN[orden](sueltas) : [t]); if (m) return m; }
    if (/^(sed|perl|gsed)$/.test(orden) && tiene(orden === 'perl' ? /^-\w*i/ : /^(-[a-zA-Z]*i|--in-place)/)) {
      const conGuion = tiene(/^(-\w*[ef]|--expression|--file)/), m = revisa(conGuion ? sueltas.slice(-1) : sueltas.length > 1 ? sueltas.slice(1) : ['.']); if (m) return m;
    }
    if (orden === 'dd') for (const x of a) if (x.startsWith('of=')) { const m = noEscribe(x.slice(3)); if (m) return m; }
    if (orden === 'patch' && !aqui && !temporal(sitio(tras(/^(-d|--directory)$/) ?? '.'))) return `${ADENTRO}: «patch» cambiaría el proyecto.`;
    if (orden === 'unzip' && !tiene(/^-\w*[lptvZ]/)) { const m = noEscribe(tras(/^-d$/) ?? '.'); if (m) return m; }
    if (orden === 'tar' && (/^[a-zA-Z]*x/.test(a[0] ?? '') || tiene(/^(-[a-zA-Z]*x|--(extract|get)$)/)) && !tiene(/^(-\w*O|--to-stdout)$/)) { const m = noEscribe(tras(/^(-C|--directory)$/) ?? '.'); if (m) return m; }
    if (orden === 'find') {
      if (tiene(/^-delete$/)) { const m = noEscribe(sueltas[0] ?? '.'); if (m) return m; }
      const i = p.findIndex(x => /^-(exec|execdir|ok)$/.test(x));
      if (i > 0) { const m = dentroDe(p.slice(i + 1).filter(x => x !== '+' && x !== ';').map(x => x === '{}' ? sueltas[0] ?? '.' : x).join(' ')); if (m) return m; }
    }

    if (orden === 'git') {
      let donde = cwd, q = p.slice(1);
      while (q[0]?.startsWith('-') && q[0] !== '--version') { const o = q.shift(); if (o === '-C') donde = sitio(q.shift() ?? '.'); else if (o === '-c' || o === '--git-dir' || o === '--work-tree') q.shift(); }
      const que = abre(q.shift() ?? 'help'), r = q.map(abre), libres = r.filter(x => !x.startsWith('-')), con = re => r.some(x => re.test(x)), valor = /^(-[bBcoju]|--(branch|depth|origin|config|jobs|reference|filter|shallow-since|upload-pack|template|reason))$/;
      const sitios = q.filter((x, i) => !x.startsWith('-') && !valor.test(q[i - 1] ?? ''));
      if (que === 'push' || que === 'send-pack' || (que === 'remote' && /^(add|set-url|remove|rename)$/.test(libres[0] ?? ''))) return `${AFUERA}: «git ${que}» subiría cambios.`;
      if (que === 'clone' || (que === 'worktree' && libres[0] === 'add')) {
        const m = noEscribe(sitios[1] ?? '.'); if (m) return m; continue;
      }
      const salida = tras(/^--output$/);
      if (salida !== undefined) { const m = noEscribe(salida); if (m) return m; }
      const mira = (GIT_MIRA.has(que) && !(que === 'fetch' && con(/:(?!refs\/remotes\/|\/\/)./) && !con(/^(https?|git@)/))) || (que === 'branch' && !libres.length && !con(/^(-[dDmMcCfu]|--(delete|move|copy|force|set-upstream|unset|edit))/)) || (que === 'branch' && con(/^(--list|-l|--contains|--merged|--no-merged|--points-at)/))
        || (que === 'tag' && (!r.length || con(/^(-l|-n|--list|--contains|--points-at|--sort)/))) || que === 'remote' || (que === 'config' && (con(/^(--get|--list|-l|get|list)/) || (libres.length === 1 && !con(/^--(unset|edit|remove|rename)/))))
        || (que === 'stash' && /^(list|show)$/.test(libres[0] ?? '')) || (que === 'worktree' && /^(list|prune)$/.test(libres[0] ?? ''))
        || (que === 'worktree' && libres[0] === 'remove' && libres[1] && temporal(sitio(libres[1])));
      if (!mira && !(donde !== null && temporal(donde))) return `${ADENTRO}: «git ${que}» cambiaría el proyecto. Haz antes una copia allí.`;
    }
    if (orden === 'gh') {
      const m = /^(?:-X|--method)=?(.*)$/, i = a.findIndex(x => m.test(x)), metodo = i < 0 ? '' : (m.exec(a[i])[1] || a[i + 1] || '').toUpperCase();
      if (sueltas[0] !== 'api' && !(sueltas[0] === 'auth' && sueltas[1] === 'status')) return `${AFUERA}. De «gh» solo vale «gh api», para leer.`;
      if ((metodo && metodo !== 'GET') || (!metodo && tiene(/^(-[fF]|--(raw-)?field|--input)/)) || tiene(/graphql/)) return `${AFUERA}: esa llamada a GitHub no es solo de lectura.`;
    }
    if (orden === 'curl' || orden === 'wget') {
      const local = a.filter(x => /^(https?:\/\/|localhost|127\.)/.test(x)).every(x => /^(https?:\/\/)?(localhost|127\.0\.0\.1)([:/]|$)/.test(x)) && tiene(/localhost|127\.0\.0\.1/);
      const i = a.findIndex(x => /^(-[a-zA-Z]*X|--request|--method)/.test(x)), metodo = i < 0 ? '' : (a[i].replace(/^(-[a-zA-Z]*X|--request|--method)=?/, '') || a[i + 1] || '').toUpperCase();
      if (!local && ((metodo && !['GET', 'HEAD', 'OPTIONS'].includes(metodo)) || (tiene(orden === 'curl' ? /^(-[a-zA-Z]*[dFT]|--(data|form|json|upload-file))/ : /^--(post|body)-/) && !tiene(/^(-[a-zA-Z]*G|--get)$/)))) return `${AFUERA}: esa orden manda datos a otra web.`;
      const fichero = tras(orden === 'curl' ? /^(-[a-zA-Z]*o|--output)$/ : /^(-[a-zA-Z]*O|--output-document)$/), carpeta = tras(orden === 'curl' ? /^--output-dir$/ : /^(-P|--directory-prefix)$/) ?? '.';
      if (fichero !== undefined) { if (fichero !== '-') { const m = noEscribe(fichero); if (m) return m; } }
      else if (orden === 'curl' ? tiene(/^(-[a-zA-Z]*O[a-zA-Z]*|--remote-name)$/) : !tiene(/^(-\w*O-|--spider|--version)$/)) { const m = noEscribe(carpeta); if (m) return m; }
    }
    if (orden === 'wrangler') {
      const seco = tiene(/^--dry-run$/), lejos = tiene(/^--remote$/);
      if (lejos || !(seco || ['dev', 'types', '--version', '--help'].includes(a[0]) || (a[0] === 'd1' && ['execute', 'migrations'].includes(a[1])))) return `${AFUERA}: «wrangler ${a[0] ?? ''}» toca la app publicada.`;
    }
    if (/^(npm|pnpm|yarn)$/.test(orden)) {
      const donde = tras(/^(--prefix|-C|--dir|--cwd)$/), aqui = cwd !== null && temporal(donde === undefined ? cwd : sitio(donde));
      if (donde !== undefined) { const i = a.findIndex(x => /^(--prefix|-C|--dir|--cwd)$/.test(x)); a.splice(i, 2); }
      if (['exec', 'x', 'dlx'].includes(a[0])) { const m = dentroDe(['npx', ...p.slice(p.findIndex(x => ['exec', 'x', 'dlx'].includes(x)) + 1)].join(' ')); if (m) return m; continue; }
      if (a[0] === 'publish') return `${AFUERA}: «${orden} publish» publica.`;
      if (!aqui && !/^(ci|test|t|run|run-script|ls|list|audit|outdated|view|explain|why|root|prefix|pack --dry-run|--version|-v)$/.test(a[0] ?? 'ls')) return `${ADENTRO}: «${orden} ${a[0]}» cambiaría las piezas del proyecto.`;
      if (!aqui && a[0] === 'audit' && a[1] === 'fix') return `${ADENTRO}: «npm audit fix» cambiaría las piezas del proyecto.`;
    }
    if (p.some(x => /(^|\/)nueva-version\.py$/.test(x)) && !aqui && /^(python3?|nueva-version\.py)$/.test(orden)) return `${ADENTRO}: poner el número de versión es de quien publica.`;
  }
  return null;
}

// ---- Comparar el proyecto antes y después ----------------------------------------------------------

function huella(carpeta) {
  const git = (...a) => execFileSync('git', ['-C', carpeta, ...a], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });
  try {
    const h = createHash('sha256').update(git('rev-parse', 'HEAD')).update(git('for-each-ref', 'refs/heads', 'refs/tags')).update(git('status', '--porcelain')).update(git('diff', 'HEAD'));
    for (const f of git('ls-files', '-oz', '--exclude-standard').toString().split('\0').filter(Boolean)) { const s = fs.lstatSync(path.join(carpeta, f)); h.update(`${f} ${s.size} ${s.mtimeMs}`); }
    return h.digest('hex');
  } catch { return ''; }
}
/** El proyecto y sus otras copias de trabajo, menos las de la carpeta temporal, que son de los agentes. */
function copias(proyecto) {
  try { return execFileSync('git', ['-C', proyecto, 'worktree', 'list', '--porcelain'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().split('\n').filter(l => l.startsWith('worktree ')).map(l => l.slice(9)).filter(c => !TEMPORALES.some(t => dentro(real(c), t))); } catch { return []; }
}
const nota = d => path.join(os.tmpdir(), `solo-mirar-${createHash('sha256').update(`${d.session_id}${d.agent_id}${d.tool_use_id}`).digest('hex').slice(0, 24)}`);

function atender(d) {
  if (!esAgente(d.agent_type)) return null;
  const proyecto = process.env.CLAUDE_PROJECT_DIR || path.join(AQUI, '..', '..'), cwd = d.cwd || proyecto;
  const carpetas = [...new Set([proyecto, ...copias(proyecto)].map(real))], ahora = () => JSON.stringify(carpetas.map(huella));
  if (d.hook_event_name !== 'PreToolUse') {
    let antes; try { antes = fs.readFileSync(nota(d), 'utf8'); fs.unlinkSync(nota(d)); } catch { return null; }
    if (antes === ahora()) return null;
    const aviso = 'El proyecto ha cambiado mientras se ejecutaba esta orden. Puede haber sido otra sesión. Si has sido tú, no sigas por ahí. En los dos casos, dilo lo primero en tu informe, con la orden que has dado.';
    return d.hook_event_name === 'PostToolUse' ? { decision: 'block', reason: aviso } : { hookSpecificOutput: { hookEventName: d.hook_event_name, additionalContext: aviso } };
  }
  const porque = d.tool_name === 'Bash' ? motivo(d.tool_input?.command ?? '', { cwd, proyecto })
    : motivo(`touch '${String(d.tool_input?.file_path ?? d.tool_input?.notebook_path ?? '').replaceAll("'", '')}'`, { cwd, proyecto });
  if (porque) return no(porque);
  if (d.tool_name === 'Bash') fs.writeFileSync(nota(d), ahora());
  return null;
}
const no = porque => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny',
  permissionDecisionReason: `${porque} (bloqueo A115). No busques otro camino: haz la prueba en una copia dentro de la carpeta temporal o, si no se puede, dilo en tu informe.` } });

if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) {
  let d = {};
  try {
    d = JSON.parse(fs.readFileSync(0, 'utf8'));
    const r = atender(d);
    if (r) console.log(JSON.stringify(r));
  } catch (e) {
    // Si falla al leer una orden, un agente no pasa. Las sesiones normales siguen siempre, también si este fichero
    // falta o está roto; en ese caso los agentes tampoco tienen bloqueo, y lo dice la prueba.
    if (esAgente(d.agent_type) && d.hook_event_name === 'PreToolUse') console.log(JSON.stringify(no(`El bloqueo ha fallado: ${e.message}`)));
  }
}
