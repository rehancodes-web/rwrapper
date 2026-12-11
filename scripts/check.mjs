// Release checks: versions agree, every module parses, the package ships what the plugin needs.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const j = (f) => JSON.parse(readFileSync(join(ROOT, f), 'utf8'));
const errs = [];

const pkg = j('package.json').version;
const plugin = j('.claude-plugin/plugin.json').version;
if (pkg !== plugin) errs.push(`package.json ${pkg} != plugin.json ${plugin}`);
const tag = process.env.GITHUB_REF_NAME;
if (tag && /^v\d/.test(tag) && tag.slice(1) !== pkg) errs.push(`tag ${tag} != package.json ${pkg}`);
if (!readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8').includes(`## ${pkg}`)) errs.push(`CHANGELOG.md has no "## ${pkg}" section`);

for (const dir of ['bin', 'lib', 'scripts', 'test']) {
  for (const f of readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.mjs'))) {
    const r = spawnSync(process.execPath, ['--check', join(ROOT, dir, f)], { encoding: 'utf8' });
    if (r.status) errs.push(`${dir}/${f} does not parse: ${r.stderr.split('\n')[0]}`);
  }
}

const hooks = j('hooks/hooks.json');
for (const ev of Object.values(hooks.hooks)) for (const h of ev.flatMap((x) => x.hooks)) {
  const m = h.command.match(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"]+)/);
  if (m && !existsSync(join(ROOT, m[1]))) errs.push(`hook points at missing ${m[1]}`);
}
// the marketplace must install a tagged commit, not the moving main branch (see scripts/pin-marketplace.mjs)
{
  const src = j('.claude-plugin/marketplace.json').plugins.find((p) => p.name === 'rwrapper')?.source || {};
  if (typeof src !== 'object' || !/^[0-9a-f]{40}$/.test(src.sha || '') || !/^v\d+\.\d+\.\d+$/.test(src.ref || '')) errs.push('marketplace.json must pin rwrapper to a release tag and its full commit sha (node scripts/pin-marketplace.mjs vX.Y.Z)');
  else {
    const t = spawnSync('git', ['rev-list', '-n', '1', src.ref], { cwd: ROOT, encoding: 'utf8' });
    if (t.status === 0 && t.stdout.trim() !== src.sha) errs.push(`marketplace.json sha ${src.sha.slice(0, 12)} is not the commit tag ${src.ref} names`);
  }
}
{
  const { PACKS } = await import('../lib/packs.mjs');
  for (const p of PACKS) if (!/^[0-9a-f]{40}$/.test(p.commit || '')) errs.push(`pack ${p.id} has no pinned commit`);
}
for (const f of j('package.json').files) if (!existsSync(join(ROOT, f))) errs.push(`package.json files lists missing ${f}`);

// "no network calls" should be checkable, not just claimed. the runtime code may not load a network
// module or call fetch, and the only programs it may start are node itself, the claude CLI (for
// plugin install), git, which only lib/packs.mjs runs, for `rwrapper pack add`, and in lib/graphify.mjs
// the installers for graphify (uv, pipx, pip) through run(), which refuses anything not in its BINS list
const NET = /\bfetch\s*\(|['"]node:(https?|http2|net|tls|dgram|dns)['"]|['"](https?|net|tls|dgram|dns)['"]\s*\)|\bWebSocket\b|\bXMLHttpRequest\b/;
const SPAWN = /\b(spawn|spawnSync|exec|execSync|execFile|execFileSync|fork)\s*\(/g;
const ALLOWED_SPAWN = { 'bin/hook.mjs': ['process.execPath'], 'bin/rw.mjs': ['process.execPath', "'claude'", "['claude'"], 'lib/packs.mjs': ["'git'"], 'lib/graphify.mjs': ['bin,'] };
for (const dir of ['bin', 'lib']) {
  for (const f of readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.mjs'))) {
    const rel = dir + '/' + f, src = readFileSync(join(ROOT, dir, f), 'utf8');
    if (rel !== 'lib/safety.mjs' && NET.test(src)) errs.push(`${rel} uses a network API`); // safety.mjs only holds patterns it looks for
    for (const m of src.matchAll(SPAWN)) {
      const arg = src.slice(m.index + m[0].length).trimStart();
      if (!(ALLOWED_SPAWN[rel] || []).some((a) => arg.startsWith(a))) errs.push(`${rel} starts a program it is not allowed to: ${arg.slice(0, 40)}`);
    }
  }
}

{
  const g = readFileSync(join(ROOT, 'lib', 'graphify.mjs'), 'utf8').match(/const BINS = new Set\(\[([^\]]*)\]\)/);
  const bins = g ? g[1].replace(/['\s]/g, '').split(',').sort().join(',') : '';
  if (bins !== 'graphify,pipx,py,python,python3,uv') errs.push(`lib/graphify.mjs may start: ${bins || '?'}, expected graphify, uv, pipx and python only`);
}

for (const d of readdirSync(join(ROOT, 'branches', 'website', 'skills'))) {
  const s = join(ROOT, 'branches', 'website', 'skills', d, 'sources');
  if (!existsSync(s)) continue;
  for (const src of readdirSync(s, { withFileTypes: true }).filter((x) => x.isDirectory())) {
    const files = readdirSync(join(s, src.name)).concat(readdirSync(s));
    if (!files.some((f) => /^(license|notice)/i.test(f))) errs.push(`${d}/sources/${src.name} has no LICENSE or NOTICE`);
  }
}

if (errs.length) { console.error('check failed:\n  ' + errs.join('\n  ')); process.exit(1); }
console.log(`check ok: ${pkg}`);
