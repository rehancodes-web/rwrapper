#!/usr/bin/env node
// Entry point for the plugin hooks. They run on every prompt, every session start and every
// Skill or Read call, so this loads only the code each hook needs instead of the whole CLI.
// Hooks never fail loudly: anything unexpected exits quietly and Claude Code carries on.
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { existsSync, statSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const quiet = (e) => { if (process.env.RWRAPPER_DEBUG) console.error(e); process.exit(0); };
process.on('uncaughtException', quiet);
process.on('unhandledRejection', quiet);

const HOME = process.env.RWRAPPER_USER_HOME || homedir();
const OUT = process.env.RWRAPPER_HOME || join(HOME, '.claude', 'rwrapper');
const CLI = join(dirname(fileURLToPath(import.meta.url)), 'rw.mjs');

switch (process.argv[2]) {
  case 'route-hook': {
    if (!existsSync(join(OUT, 'route.json'))) break; // not built yet: nothing to route with
    const { runHook } = await import('../lib/route.mjs');
    await runHook(OUT);
    break;
  }
  case 'rival-hook': {
    // most Read calls happen with nothing to flag: answer before loading any routing code
    if (!existsSync(join(OUT, 'rivals.json')) && !existsSync(join(OUT, 'quarantine.json'))) break;
    const { runRivalHook } = await import('../lib/conflicts.mjs');
    await runRivalHook(OUT);
    break;
  }
  case 'refresh': {
    const m = join(OUT, 'manifest.json');
    if (!existsSync(m)) break;
    const { skillRoots } = await import('../lib/scan.mjs');
    if (!stale(statSync(m).mtimeMs, skillRoots(HOME))) break;
    spawn(process.execPath, [CLI, 'build', '--home', HOME, '--out', OUT], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    break;
  }
}

// a skill folder or SKILL.md newer than the last build means something changed
function stale(built, roots) {
  for (const r of roots) {
    let ents;
    try { if (statSync(r.dir).mtimeMs > built) return true; ents = readdirSync(r.dir); } catch { continue; }
    for (const d of ents) { try { if (statSync(join(r.dir, d, 'SKILL.md')).mtimeMs > built) return true; } catch {} }
  }
  return false;
}
