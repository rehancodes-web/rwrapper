import { existsSync, readFileSync, renameSync, unlinkSync, writeFileSync, rmdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { readJSON, writeAtomic } from './fsx.mjs';
import { SECTIONS, SUB_LABELS } from './taxonomy.mjs';

const digest = (text) => createHash('sha256').update(text).digest('hex');

// Keep native entry points small. The detailed catalogs live with the index.
export function syncGuides(dir, out, remove = false) {
  const state = join(out, 'native-hubs.json');
  const previous = readJSON(state);
  const desired = new Map();
  if (!remove) {
    const { docs } = readJSON(join(out, 'route.json'));
    for (const hub of new Set(docs.map((d) => d.h))) {
      if (!/^r[a-z0-9-]+$/.test(hub)) continue;
      const name = 'rwrapper-' + (hub === 'rwebsite' ? 'webdev' : hub.slice(1));
      const guide = join(out, 'tree', 'webdev.md');
      if (hub === 'rwebsite' && existsSync(guide)) {
        desired.set(name, readFileSync(guide, 'utf8'));
        continue;
      }
      const section = SECTIONS.find((s) => s.hub === hub);
      const topics = new Set(docs.filter((d) => d.h === hub).map((d) => SUB_LABELS[d.u] || d.u));
      const label = section?.label || hub.slice(1);
      const description = 'Coordinate ' + label + ' tasks covering ' + [...topics].join(', ').slice(0, 450) + '.';
      const catalog = resolve(out, 'hubs', hub, 'SKILL.md').replaceAll('\\', '/');
      desired.set(name, [
        '---', 'name: ' + name, 'description: ' + JSON.stringify(description), '---',
        '# rwrapper → ' + label, '',
        'Read the catalog at ' + catalog + '. Match each requested deliverable to its sections, including related entries.',
        'Read and apply the matching SKILL.md files in dependency order. Combine complementary skills, skip duplicates and respect exclusions.',
        'For work spanning multiple hubs, use the other catalogs in ' + resolve(out, 'hubs').replaceAll('\\', '/') + '. Verify each deliverable.',
        '',
      ].join('\n'));
    }
  }
  const owned = {};
  for (const name of new Set([...Object.keys(previous), ...desired.keys()])) {
    if (!/^rwrapper-[a-z0-9-]+$/.test(name)) continue;
    const folder = join(dir, 'skills', name);
    const file = join(folder, 'SKILL.md');
    const current = existsSync(file) ? readFileSync(file, 'utf8') : null;
    const next = desired.get(name);
    if (current !== null && digest(current) !== previous[name]) {
      if (current !== next) console.error('Keeping existing skill: ' + name);
      continue;
    }
    if (next) {
      if (current !== next) writeAtomic(file, next);
      owned[name] = digest(next);
    } else if (current !== null) {
      unlinkSync(file);
      try { rmdirSync(folder); } catch (e) { if (e.code !== 'ENOTEMPTY') throw e; }
    }
  }
  if (remove) {
    if (existsSync(state)) unlinkSync(state);
  } else writeAtomic(state, JSON.stringify(owned));
}

// Keep the prompt hook independent of a checkout or an expiring npx cache.
// the files are whatever route.mjs imports, followed all the way down, so a new import can't be missed
export function runtimeFiles(root) {
  const files = new Set(['route.mjs']);
  for (const f of files) {
    const src = readFileSync(join(root, 'lib', f), 'utf8');
    for (const m of src.matchAll(/(?:from|import\()\s*'\.\/([\w-]+\.mjs)'/g)) files.add(m[1]);
  }
  return [...files];
}
function installRuntime(root, runtime, out) {
  for (const file of runtimeFiles(root)) {
    writeAtomic(join(runtime, file), readFileSync(join(root, 'lib', file)));
  }
  writeAtomic(join(runtime, 'prompt.mjs'), [
    "import { runHook } from './route.mjs';",
    `await runHook(${JSON.stringify(resolve(out))}, { codex: true });`,
    '',
  ].join('\n'));
}

function commandFor(file) {
  if (process.platform === 'win32') {
    if (/["%`$\r\n]/.test(file)) throw new Error('Unsupported character in Codex hook path');
    return `node "${file}"`;
  }
  const quote = (path) => "'" + path.replaceAll("'", "'\\''") + "'";
  return quote(process.execPath) + ' ' + quote(file);
}

export function configureCodex({ dir, root, out, remove = false }) {
  const file = join(dir, 'hooks.json');
  const runtime = join(dir, 'rwrapper', 'router');
  const command = commandFor(join(runtime, 'prompt.mjs'));
  const config = readJSON(file);
  const object = (v) => v && typeof v === 'object' && !Array.isArray(v);
  if (!object(config) || ('hooks' in config && !object(config.hooks))) throw new Error(`Invalid hooks in ${file}`);
  config.hooks ??= {};
  const groups = config.hooks.UserPromptSubmit ?? [];
  if (!Array.isArray(groups) || groups.some((g) => !Array.isArray(g?.hooks))) throw new Error(`Invalid UserPromptSubmit in ${file}`);
  const ours = (h) => h.type === 'command' && h.command === command;
  const present = groups.some((g) => g.hooks.some(ours));
  if (!remove) installRuntime(root, runtime, out);
  if (present === !remove) return file;
  if (remove) {
    for (const group of groups) group.hooks = group.hooks.filter((h) => !ours(h));
    config.hooks.UserPromptSubmit = groups.filter((g) => g.hooks.length);
    if (!config.hooks.UserPromptSubmit.length) delete config.hooks.UserPromptSubmit;
  } else {
    config.hooks.UserPromptSubmit = [...groups, { hooks: [{ type: 'command', command, timeout: 5 }] }];
  }
  const text = JSON.stringify(config, null, 2) + '\n';
  if (!existsSync(file)) {
    writeFileSync(file, text, { flag: 'wx' });
    return file;
  }
  const tmp = file + '.rwrapper.tmp';
  writeFileSync(tmp, text, { flag: 'wx' });
  try { renameSync(tmp, file); }
  finally { if (existsSync(tmp)) unlinkSync(tmp); }
  return file;
}
