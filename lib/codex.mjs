import { existsSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readJSON, writeAtomic } from './fsx.mjs';

// Keep the prompt hook independent of a checkout or an expiring npx cache.
function installRuntime(root, runtime, out) {
  for (const name of ['webdev', 'route', 'bm25', 'text', 'config', 'flow', 'taxonomy', 'fsx']) {
    const file = name + '.mjs';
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
