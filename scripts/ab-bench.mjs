// Does Claude open the right skill more often with rwrapper than without it? The router evals can't
// say: they score the router, not Claude. This runs the same prompts through the claude CLI twice, in
// two throwaway project folders that hold the same skills, one plain and one with rwrapper applied.
//
//   node scripts/ab-bench.mjs [--tasks 40] [--model haiku] [--prompts test/heldout.json] [--jobs 4]
//        [--max-usd 0.25] [--dir <folder>] [--keep] [--reuse] [--setup-only] [--json <file>]
//
// It uses your Claude plan or API credit: two short runs per task. Your own ~/.claude is only read: skills
// are linked, user settings are left out with --setting-sources project, and Claude gets the Skill
// and Read tools and nothing else, so it can't write files or run commands.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const has = (k) => process.argv.includes('--' + k);
const BASE = resolve(opt('dir', join(tmpdir(), 'rw-ab')));
const SRC = join(homedir(), '.claude', 'skills');
const arms = { without: join(BASE, 'without'), with: join(BASE, 'with') };
const outDir = join(arms.with, '.claude', 'rwrapper');
const fwd = (p) => p.replace(/\\/g, '/');
const isHub = (f) => { try { return /^description: "?Hub for .+ load (it )?before /m.test(readFileSync(f, 'utf8').slice(0, 2500)); } catch { return true; } };

// the links go one by one before anything recursive, so nothing can ever delete through one into the
// real skills folder. done after every run too, since temp cleaners don't all stop at links
function unlinkAll() {
  for (const dir of Object.values(arms)) {
    const skills = join(dir, '.claude', 'skills');
    if (existsSync(skills)) for (const n of readdirSync(skills)) { const p = join(skills, n); if (lstatSync(p).isSymbolicLink()) unlinkSync(p); }
  }
}

function setup() {
  unlinkAll();
  const names = readdirSync(SRC).filter((n) => existsSync(join(SRC, n, 'SKILL.md')) && !isHub(join(SRC, n, 'SKILL.md')));
  for (const dir of Object.values(arms)) {
    const skills = join(dir, '.claude', 'skills');
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(skills, { recursive: true });
    for (const n of names) symlinkSync(join(SRC, n), join(skills, n), 'junction');
  }
  const rw = (...a) => execFileSync(process.execPath, [join(ROOT, 'bin', 'rw.mjs'), ...a, '--home', arms.with, '--out', outDir], { encoding: 'utf8', env: { ...process.env, RWRAPPER_HOME: '', RWRAPPER_USER_HOME: '' } });
  rw('apply');
  const f = join(arms.with, '.claude', 'settings.json');
  const s = JSON.parse(readFileSync(f, 'utf8'));
  s.hooks = { UserPromptSubmit: [{ hooks: [{ type: 'command', command: `node "${fwd(join(ROOT, 'bin', 'hook.mjs'))}" route-hook`, timeout: 10 }] }] };
  writeFileSync(f, JSON.stringify(s, null, 2));
  return names.length;
}

function ask(arm, prompt) {
  const args = ['-p', '--model', opt('model', 'haiku'), '--output-format', 'stream-json', '--verbose', '--setting-sources', 'project',
    '--strict-mcp-config', '--tools', 'Skill,Read', '--allowedTools', 'Skill,Read', '--no-session-persistence', '--max-budget-usd', opt('max-usd', '0.25')];
  const env = { ...process.env, ...(arm === 'with' ? { RWRAPPER_HOME: outDir, RWRAPPER_USER_HOME: arms.with } : {}) };
  return new Promise((res) => {
    const t0 = Date.now();
    const c = spawn('claude', args, { cwd: arms[arm], env, shell: process.platform === 'win32', windowsHide: true });
    let buf = '', err = '';
    const kill = setTimeout(() => c.kill(), 180000);
    c.stdout.on('data', (d) => { buf += d; });
    c.stderr.on('data', (d) => { err += d; });
    c.on('error', (e) => { err += e.message; });
    c.on('close', () => {
      clearTimeout(kill);
      const opened = []; let end = null;
      for (const line of buf.split('\n')) {
        let m; try { m = JSON.parse(line); } catch { continue; }
        if (m.type === 'result') end = m;
        for (const x of m.type === 'assistant' ? m.message?.content || [] : []) {
          if (x.type !== 'tool_use') continue;
          const p = x.name === 'Skill' ? x.input?.skill : fwd(String(x.input?.file_path || '')).match(/([^/]+)\/SKILL\.md$/i)?.[1];
          if (p) opened.push(String(p).replace(/^\//, ''));
        }
      }
      const u = end?.usage || {};
      res({ opened, ok: !!end && !end.is_error, ms: Date.now() - t0, turns: end?.num_turns || 0, usd: end?.total_cost_usd || 0,
        tokens: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0), out: u.output_tokens || 0, err: end && !end.is_error ? '' : String(end?.result || err || 'no answer').slice(0, 160) });
    });
    c.stdin.end(prompt + '\n\nThere is no project here. Answer with a short plan for how you would do this, at most 6 lines.');
  });
}

// a right answer is any skill the task is labelled with, its duplicates, or one on a labelled shelf
function judge() {
  const g = JSON.parse(readFileSync(join(outDir, 'graph.json'), 'utf8'));
  const up = new Map(g.links.filter((l) => ['duplicate_of', 'near_duplicate_of', 'merged_into'].includes(l.relation)).map((l) => [l.source, l.target]));
  const canon = (n) => { for (let i = 0; i < 5 && up.has(n); i++) n = up.get(n); return n; };
  const shelf = new Map(JSON.parse(readFileSync(join(outDir, 'route.json'), 'utf8')).docs.map((d) => [d.n, d.s + '/' + d.u]));
  const known = new Set(g.nodes.filter((n) => n.file_type === 'skill').map((n) => n.id));
  return { real: (n) => known.has(n), right: (n, want) => want.some((w) => (w.startsWith('sub:') ? shelf.get(canon(n)) === w.slice(4) : canon(n) === canon(w))) };
}

if (!has('reuse') && !has('cleanup')) console.log(`set up two folders with ${setup()} linked skills in ${BASE}`);
if (!has('setup-only') && !has('cleanup')) {
  const all = JSON.parse(readFileSync(resolve(opt('prompts', join(ROOT, 'test', 'heldout.json'))), 'utf8'));
  const tasks = all.slice(0, Number(opt('tasks', 40)));
  const { real, right } = judge();
  const jobs = tasks.flatMap(([p, want], i) => Object.keys(arms).map((arm) => ({ i, arm, p, want })));
  const rows = [];
  await Promise.all(Array.from({ length: Number(opt('jobs', 4)) }, async () => {
    for (let j; (j = jobs.shift());) {
      const r = await ask(j.arm, j.p);
      const skills = r.opened.filter(real);
      rows.push({ ...j, ...r, skills, right: skills.some((n) => right(n, j.want)) });
      console.log(`${r.ok ? ' ' : '!'} ${j.arm.padEnd(8)} ${rows.at(-1).right ? '✓' : skills.length ? '✗' : '·'} ${j.p.slice(0, 52).padEnd(52)} ${r.opened.join(', ') || '(no skill)'} ${r.err}`);
    }
  }));
  const sum = (l, k) => l.reduce((n, r) => n + r[k], 0);
  console.log(`\n${opt('model', 'haiku')}, ${tasks.length} tasks   right skill opened · any skill opened · input tokens · seconds · usd per task`);
  for (const arm of Object.keys(arms)) {
    const l = rows.filter((r) => r.arm === arm && r.ok), n = l.length || 1;
    console.log(`  ${arm.padEnd(8)} ${sum(l, 'right')}/${l.length} (${Math.round(100 * sum(l, 'right') / n)}%) · ${l.filter((r) => r.skills.length).length}/${l.length} · ${Math.round(sum(l, 'tokens') / n)} · ${(sum(l, 'ms') / n / 1000).toFixed(1)} · ${(sum(l, 'usd') / n).toFixed(4)}`);
  }
  const bad = rows.filter((r) => !r.ok).length;
  if (bad === rows.length) { console.error(`\nevery run failed: ${rows[0]?.err}\nif that says the login has run out, run \`claude\` once, sign in and try again`); process.exitCode = 1; }
  if (bad) console.log(`  ${bad} run(s) failed and are left out`);
  if (opt('json')) writeFileSync(opt('json'), JSON.stringify(rows, null, 2));
}
if (has('cleanup') || (!has('keep') && !has('setup-only'))) unlinkAll();
