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
for (const f of j('package.json').files) if (!existsSync(join(ROOT, f))) errs.push(`package.json files lists missing ${f}`);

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
