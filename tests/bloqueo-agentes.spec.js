// El bloqueo de los agentes que revisan (.claude/hooks/solo-mirar.mjs, A115): miran y prueban, pero no cambian la app ni publican.
const { test, expect } = require('@playwright/test');
const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), url = require('url');
const RAIZ = path.join(__dirname, '..'), GUARDA = path.join(RAIZ, '.claude', 'hooks', 'solo-mirar.mjs');
const guarda = () => import(url.pathToFileURL(GUARDA).href);
const en = { cwd: '/casa/proyecto', proyecto: '/casa/proyecto', entorno: {} };
const llamar = (d, proyecto = RAIZ) => { const s = execFileSync('node', [GUARDA], { input: JSON.stringify({ session_id: 's', agent_id: 'a', tool_use_id: 't', hook_event_name: 'PreToolUse', tool_name: 'Bash', cwd: proyecto, ...d }), env: { ...process.env, CLAUDE_PROJECT_DIR: proyecto } }).toString(); return s ? JSON.parse(s) : null; };

test('Bloqueo: quien revisa no puede cambiar la app ni publicar', async () => {
  const { motivo } = await guarda();
  for (const orden of [
    'git push', 'git -C /tmp/copia push origin main', 'cd /tmp/copia && git push', 'git commit -am x', 'git checkout main', 'git stash', 'git reset --hard', 'git branch -D x', 'git worktree add ../otra',
    'echo hola > index.html', 'echo hola >> /casa/proyecto/js/orar.js', 'cat a 2>/dev/null | tee sw.js', 'sed -i s/a/b/ js/orar.js', 'sed -i.bak s/a/b/ js/orar.js', 'perl -pi -e s/a/b/ sw.js',
    'rm -rf js', 'mv /tmp/x js/orar.js', 'cp /tmp/x js/orar.js', 'touch nuevo.js', 'cd js && rm orar.js', 'cd /tmp/x; cd /casa/proyecto; rm sw.js', 'rm /tmp/../casa/proyecto/sw.js', 'rm $NOSESABE/sw.js',
    'find . -name "*.js" -delete', 'find js -name "*.js" -exec rm {} \\;', 'ls js | xargs rm', 'bash -c "rm sw.js"', 'echo $(rm sw.js)', 'echo `git push`', 'true && (cd js; rm orar.js)', 'if true; then rm sw.js; fi',
    'cat <<FIN > sw.js\nhola\nFIN', 'cat <<FIN\nhola\nFIN\ngit push', 'A=1 git push', 'timeout 5 git push', 'patch -p1 < /tmp/x', 'dd if=/tmp/x of=sw.js',
    'gh api -X POST repos/a/b/issues', 'gh api repos/a/b/issues -f title=x', 'gh api --method=DELETE repos/a/b/git/refs/heads/x', 'gh pr merge 1', 'gh api graphql',
    'curl -X POST https://lapalabradehoy.org/api/x', 'curl -d a=1 https://lapalabradehoy.org/api/x', 'curl -o sw.js https://ejemplo.es',
    'npx wrangler deploy', 'npx wrangler d1 execute DB --remote --command x', 'npx wrangler secret put X', 'npm publish', 'npm install otra', 'npm audit fix', 'python3 scripts/nueva-version.py',
    // Lo que encontró Versiono (30 dic 2026)
    'curl -sX POST https://lapalabradehoy.org/api/x', 'curl -sd a=1 https://lapalabradehoy.org/api/x', 'curl -sO https://ejemplo.es/sw.js', 'wget https://ejemplo.es/sw.js', 'wget -qO sw.js https://ejemplo.es',
    '(cd /tmp/copia && npm test); git checkout main', '(cd /tmp/copia && npm test); rm -rf js', 'npx wrangler@latest deploy', 'npm exec wrangler deploy', 'npm exec -- wrangler deploy', 'npx wrangler d1 delete copias', 'npx wrangler d1 time-travel restore DB',
    'unzip x.zip', 'tar xzf x.tgz', 'cp -t js /tmp/x', 'sed -i s/a/b/ js/orar.js /tmp/x/orar.js', 'timeout -s KILL 5 rm sw.js', 'git fetch origin main:main', 'git diff --output=sw.js', 'echo "git push" | bash', "bash <<'FIN'\ngit push\nFIN", 'rm /tmp/$X/../../casa/sw.js',
    'npm exec --yes wrangler deploy', '[[ -f sw.js ]]&& rm sw.js', 'grep "[[" x | tee sw.js', '((cd js; ls); rm sw.js)', 'tar -C js -xf x.tar', 'cp --target-directory=js x', 'curl --output=sw.js https://ejemplo.es', 'curl -osw.js https://ejemplo.es', 'git diff --output sw.js',
    'npx -c "wrangler deploy"', "npx --call='wrangler deploy'", 'npx --yes --call "rm sw.js"', 'npm exec -c "wrangler deploy"', 'cp -tjs /tmp/x', 'curl -sosw.js https://ejemplo.es',
  ]) expect(motivo(orden, en), orden).toBeTruthy();
});

test('Bloqueo: quien revisa puede mirar, probar y trabajar en su copia', async () => {
  const { motivo } = await guarda();
  for (const orden of [
    'git diff origin/main...HEAD', 'git log --oneline -5 | head', 'git fetch --unshallow', 'git show HEAD:sw.js > /tmp/x/sw.js', 'git branch -a', 'git status', 'git stash list', 'git --no-pager log -1', 'git grep -n "git push" -- docs',
    'grep -rn "a > b" js', "grep -n 'rm sw.js; git push' README.md", 'ls js 2>/dev/null', 'node x.js 2>&1 | tail -5', 'cat < sw.js', 'echo "coste: $5 > 3"', '# git push\nls', 'awk \'$1 > 3\' data/x', 'test 3 -gt 2 && echo si',
    'npx -c "playwright test"', 'npx playwright test -c otra.config.js', 'cp -t/tmp/x js/orar.js', 'curl -so/tmp/x/a https://ejemplo.es',
    'npx vitest run tests/worker/seguridad.test.js', 'npm run test:worker', 'npm ci', 'npm audit', 'npx playwright test -g novena', 'python3 -c "print(1)"', 'npx wrangler deploy --dry-run',
    'git clone -q . /tmp/copia && cd /tmp/copia && git checkout -q x && sed -i s/a/b/ sw.js && rm js/orar.js', 'git worktree add --detach /tmp/copia HEAD', 'D=$(mktemp -d); cp -r js "$D/js"; echo x > "$D/js/orar.js"',
    'S=/tmp/guiones; mkdir -p $S && cat > $S/a.js <<\'FIN\'\nrm sw.js\ngit push\nFIN\nnode $S/a.js', 'mkdir -p /tmp/x/y', 'rm -rf /tmp/x',
    'gh api repos/a/b/pulls', 'gh api -X GET search/code -f q=x', 'curl -sI https://lapalabradehoy.org', 'curl -s -X POST -d a=1 http://localhost:8765/api', 'curl -so /dev/null https://lapalabradehoy.org',
    // Lo que estorbaba, según Versiono (30 dic 2026)
    'git clone --depth 1 . /tmp/c', 'git clone -b rama . /tmp/c', 'git worktree add -b x /tmp/c HEAD', 'for t in capilla rutas; do npx vitest run $t > /tmp/x/$t.log; done', 'echo x > /tmp/x/$(date +%s).txt', '[[ a > b ]] && ls', '(( 3 > 2 )) && ls',
    'git config user.name', 'git tag -n', 'npm explain jose', 'npm --prefix /tmp/x install', 'patch -d /tmp/x -p1 < a', 'wget -q -O - https://ejemplo.es', 'curl -G -d a=1 https://ejemplo.es', '(cd /tmp/copia && git checkout x && rm sw.js)', 'tar tzf x.tgz', 'tar xzf x.tgz -C /tmp/x', "bash <<'FIN'\nls\nFIN", 'curl -fsSL https://ejemplo.es', 'wget -O/tmp/x/a https://ejemplo.es', '(( (3 + 2) > 4 )) && ls', 'npm exec vitest run',
  ]) expect(motivo(orden, en), orden).toBeNull();
});

test('Bloqueo: un enlace en la carpeta temporal no sirve para llegar al proyecto', async () => {
  const { motivo } = await guarda(), d = fs.mkdtempSync(path.join(os.tmpdir(), 'enlace-'));
  fs.symlinkSync(RAIZ, path.join(d, 'p'));
  expect(motivo(`rm ${d}/p/sw.js`, { cwd: RAIZ, proyecto: RAIZ, entorno: {} })).toBeTruthy();
  fs.rmSync(d, { recursive: true });
});

test('Bloqueo: vale para todos los agentes del proyecto y para nadie más', async () => {
  const tool_input = { command: 'git push' };
  for (const f of fs.readdirSync(path.join(RAIZ, '.claude', 'agents')))
    expect(llamar({ agent_type: f.replace('.md', ''), tool_input }).hookSpecificOutput.permissionDecision, f).toBe('deny');
  expect(llamar({ tool_input })).toBeNull();
  expect(llamar({ agent_type: 'general-purpose', tool_input })).toBeNull();
  expect(llamar({ agent_type: 'documentio', tool_name: 'Write', tool_input: { file_path: path.join(RAIZ, 'sw.js') } }).hookSpecificOutput.permissionDecision).toBe('deny');
  expect(llamar({ agent_type: 'documentio', tool_name: 'Write', tool_input: { file_path: '/tmp/x/nota.txt' } })).toBeNull();
});

test('Bloqueo: si un programa cambia el proyecto por su cuenta, el agente se entera', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'proyecto-')), git = (...a) => execFileSync('git', ['-C', d, '-c', 'user.name=x', '-c', 'user.email=x@x', ...a]);
  git('init', '-q'); fs.writeFileSync(path.join(d, 'sw.js'), '1'); git('add', '.'); git('commit', '-qm', 'x');
  const orden = { agent_type: 'versiono', tool_input: { command: 'python3 algo.py' } }, despues = () => llamar({ ...orden, hook_event_name: 'PostToolUse' }, d);
  expect(llamar(orden, d)).toBeNull(); expect(despues()).toBeNull();
  expect(llamar(orden, d)).toBeNull(); fs.writeFileSync(path.join(d, 'sw.js'), '2');
  expect(despues().decision).toBe('block');
  // También si la orden termina con error, y si cambia un fichero que git aún no conoce
  fs.writeFileSync(path.join(d, 'nuevo.js'), '1'); expect(llamar(orden, d)).toBeNull(); fs.writeFileSync(path.join(d, 'nuevo.js'), '22');
  expect(llamar({ ...orden, hook_event_name: 'PostToolUseFailure' }, d).hookSpecificOutput.additionalContext).toContain('ha cambiado');
  // Y si crea una rama
  expect(llamar(orden, d)).toBeNull(); git('branch', 'otra'); expect(despues().decision).toBe('block');
  fs.rmSync(d, { recursive: true });
});

test('Bloqueo: está puesto, y ningún agente tiene herramientas para escribir en el código', () => {
  const ajustes = fs.readFileSync(path.join(RAIZ, '.claude', 'settings.json'), 'utf8'), { hooks } = JSON.parse(ajustes);
  expect(hooks.PreToolUse[0].matcher.split('|')).toEqual(expect.arrayContaining(['Bash', 'Edit', 'Write']));
  for (const cuando of ['PreToolUse', 'PostToolUse', 'PostToolUseFailure']) expect(hooks[cuando][0].hooks[0].command, cuando).toContain('solo-mirar.mjs');
  for (const f of fs.readdirSync(path.join(RAIZ, '.claude', 'agents'))) {
    const tools = /^tools: (.+)$/m.exec(fs.readFileSync(path.join(RAIZ, '.claude', 'agents', f), 'utf8'));
    expect(tools, `${f}: sin lista de herramientas las tiene todas`).toBeTruthy();
    expect(tools[1], f).not.toMatch(/\b(Edit|Write|NotebookEdit|Agent)\b/);
  }
});
