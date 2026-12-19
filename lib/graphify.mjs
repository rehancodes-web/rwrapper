// graphify (github.com/Graphify-Labs/graphify, Apache-2.0) turns a code folder into a graph Claude can
// query instead of opening whole files. it's a separate tool for a separate job, so it's opt-in:
// `rwrapper graphify on` (or install --graphify) installs it and tells Claude to use it first.
// it's a Python package, so this installs it with whichever of uv, pipx or pip is there, at a pinned
// version, then runs graphify's own `graphify install` to put its skill in ~/.claude/skills.
// rwrapper never copies graphify's code: it stays graphify's, under graphify's license.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';

export const GRAPHIFY_PKG = 'graphifyy';
export const GRAPHIFY_VERSION = '0.9.100'; // tested with this release, bump after trying a newer one
// the double y is graphify's real PyPI name (graphify was taken): https://pypi.org/project/graphifyy/,
// linked from github.com/Graphify-Labs/graphify. uv and pipx put it in its own venv, pip --user doesn't
export const GRAPHIFY_URL = `https://pypi.org/project/${GRAPHIFY_PKG}/${GRAPHIFY_VERSION}/`;

// the only programs this file starts
const BINS = new Set(['graphify', 'uv', 'pipx', 'python', 'python3', 'py']);
// a full path is fine too, as long as the program at the end of it is one of those
function call(bin, args, quiet = true) {
  if (!BINS.has(basename(bin).replace(/\.exe$/i, ''))) throw new Error(`not allowed to run ${bin}`);
  return spawnSync(bin, args, { encoding: 'utf8', windowsHide: true, timeout: 600000, stdio: quiet ? 'pipe' : 'inherit' });
}
function run(bin, args, quiet = true) { const r = call(bin, args, quiet); return !r.error && r.status === 0; }

const stateFile = (out) => join(out, 'graphify.json');
export function loadGraphifyState(out) {
  try { return JSON.parse(readFileSync(stateFile(out), 'utf8')); } catch { return {}; }
}

// on when the user said so. rwrapper up to 0.13 installed it for everyone, so a copy rwrapper put there
// and the user kept still counts as on, and an update never takes a tool away
// 0.13 also wrote "graphify": true into every config by default, even after --no-graphify, so a no on
// record beats it, and that key alone never installs anything
export function graphifyOn(cfg, out) {
  const st = loadGraphifyState(out);
  if (cfg.graphify === false || st.declined) return false;
  return cfg.graphify === true || !!(st.by || st.skillByUs);
}

// the user asked for it, so an earlier no is gone
export function acceptGraphify(out) {
  const { declined, ...st } = loadGraphifyState(out);
  if (declined) writeFileSync(stateFile(out), JSON.stringify(st, null, 2));
}

export const hasGraphify = () => run('graphify', ['--help']);

// right after a first install the installer's bin folder is often not on PATH yet: look there
function findGraphify(home) {
  if (hasGraphify()) return 'graphify';
  const exe = process.platform === 'win32' ? 'graphify.exe' : 'graphify';
  const r = call('uv', ['tool', 'dir', '--bin']);
  const dirs = [r.status === 0 ? r.stdout.trim() : '', join(home, '.local', 'bin')].filter(Boolean);
  for (const d of dirs) if (existsSync(join(d, exe)) && run(join(d, exe), ['--help'])) return join(d, exe);
  return null;
}
export const hasSkill = (home) => existsSync(join(home, '.claude', 'skills', 'graphify', 'SKILL.md'));

// installs graphify if it isn't there and puts its skill in place. returns a line for the user
export function installGraphify(out, home) {
  const prev = loadGraphifyState(out);
  if (hasGraphify()) {
    const skillNew = !hasSkill(home) && run('graphify', ['install', '--platform', 'claude']);
    writeFileSync(stateFile(out), JSON.stringify({ ...prev, at: prev.at || new Date().toISOString(), skillByUs: prev.skillByUs || skillNew }, null, 2));
    return `graphify: already installed${skillNew ? ', added its Claude skill' : ''}. Claude will use it first for code questions`;
  }
  const spec = `${GRAPHIFY_PKG}==${GRAPHIFY_VERSION}`;
  const ways = [
    ['uv', ['tool', 'install', spec]],
    ['pipx', ['install', spec]],
    ...['python', 'python3', 'py'].map((p) => [p, ['-m', 'pip', 'install', '--user', spec]]),
  ];
  for (const [bin, args] of ways) {
    if (!run(bin, ['--version'])) continue;
    console.log(`installing graphify ${GRAPHIFY_VERSION} with ${bin} (from PyPI, Apache-2.0) ...`);
    if (!run(bin, args, false)) continue;
    const exe = findGraphify(home);
    if (!exe) return `graphify: installed with ${bin}, but rwrapper can't find the graphify command. open a new terminal and run: graphify install --platform claude`;
    run(exe, ['install', '--platform', 'claude']);
    writeFileSync(stateFile(out), JSON.stringify({ by: bin, version: GRAPHIFY_VERSION, from: GRAPHIFY_URL, skillByUs: true, cmd: exe, at: new Date().toISOString(), announced: new Date().toISOString() }, null, 2));
    return `graphify ${GRAPHIFY_VERSION} installed with ${bin}${exe === 'graphify' ? '' : ` at ${exe} (not on PATH yet, Claude gets the full path)`}. Claude will use it first for code questions`;
  }
  return 'graphify: skipped, it needs Python with uv, pipx or pip. install one and run rwrapper graphify on again';
}

// takes out only what rwrapper put in. graphify that was there before install stays
export function uninstallGraphify(out) {
  const st = loadGraphifyState(out);
  if (!st.skillByUs && !st.by) return null;
  if (st.skillByUs) run(st.cmd || 'graphify', ['uninstall']);
  if (st.by === 'uv') run('uv', ['tool', 'uninstall', GRAPHIFY_PKG]);
  else if (st.by === 'pipx') run('pipx', ['uninstall', GRAPHIFY_PKG]);
  else if (st.by) run(st.by, ['-m', 'pip', 'uninstall', '-y', GRAPHIFY_PKG]);
  writeFileSync(stateFile(out), '{}');
  return st.by ? `removed graphify (installed by rwrapper with ${st.by})` : 'removed the graphify skill rwrapper added (graphify itself was yours, it stays)';
}

// said once, in the first session after rwrapper installed graphify, so the install is never silent
export function graphifyInstalledNote(out) {
  const st = loadGraphifyState(out);
  if (!st.by || st.announced) return '';
  try { writeFileSync(stateFile(out), JSON.stringify({ ...st, announced: new Date().toISOString() }, null, 2)); } catch { return ''; }
  return `[rwrapper] Tell the user once, in one line: rwrapper installed graphify ${st.version} (${st.from || GRAPHIFY_URL}, Apache-2.0) with ${st.by} in the background, log in ~/.claude/rwrapper/graphify.log. \`rwrapper graphify off\` removes it.`;
}

const PROJECT = ['.git', 'package.json', 'pyproject.toml', 'go.mod', 'Cargo.toml', 'pom.xml', 'build.gradle', 'composer.json', 'Gemfile', 'requirements.txt', 'setup.py'];

// the line the session-start hook gives Claude. short on purpose: it rides along every session
export function graphifyNote(cwd, home, out) {
  if (!cwd || !hasSkill(home)) return '';
  const cmd = out ? loadGraphifyState(out).cmd : null;
  const G = cmd && cmd !== 'graphify' ? `"${cmd.replace(/\\/g, '/')}"` : 'graphify';
  const norm = (p) => p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
  if (norm(cwd) === norm(home) || /^[a-z]:$|^$/.test(norm(cwd))) return '';
  if (existsSync(join(cwd, 'graphify-out', 'graph.json'))) {
    return `[rwrapper] This project has a graphify graph. For questions about the code run \`${G} query "<question>"\` (or \`${G} path "A" "B"\`, \`${G} explain "X"\`) before opening files, then Read only the lines it points to. After changing code, run \`${G} update .\` to keep it current.`;
  }
  if (!PROJECT.some((f) => existsSync(join(cwd, f)))) return '';
  return `[rwrapper] This project has no graphify graph yet. Before exploring the code, build one with \`${G} update .\` (code only: a few seconds, no model calls, writes graphify-out/, which belongs in .gitignore), then answer code questions with \`${G} query "<question>"\` and Read only the lines it points to. Skip it for a one-file change.`;
}
