// Finds every installed skill and parses it in parallel worker threads, with an mtime cache
// so a rebuild only re-reads skills that changed.
import { Worker } from 'node:worker_threads';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { writeAtomic } from './fsx.mjs';
import { join, dirname } from 'node:path';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';

const CACHE_VERSION = 4; // bump when tokenizer or record shape changes
const WORKER = join(dirname(fileURLToPath(import.meta.url)), 'scan-worker.mjs');

export function skillRoots(home) {
  const roots = [{ dir: join(home, '.claude', 'skills'), prefix: '', source: 'user' }];
  const ipFile = join(home, '.claude', 'plugins', 'installed_plugins.json');
  if (existsSync(ipFile)) {
    try {
      const ip = JSON.parse(readFileSync(ipFile, 'utf8'));
      for (const [key, val] of Object.entries(ip.plugins || {})) {
        const list = Array.isArray(val) ? val : [val];
        for (const v of list) {
          const dir = v && v.installPath && join(v.installPath, 'skills');
          if (dir && existsSync(dir)) roots.push({ dir, prefix: key.split('@')[0] + ':', source: 'plugin:' + key });
        }
      }
    } catch { /* unreadable plugin list: user skills only */ }
  }
  return roots;
}

export function listSkills(roots) {
  const out = [];
  for (const r of roots) {
    let ents;
    try { ents = readdirSync(r.dir, { withFileTypes: true }); } catch { continue; } // missing or unreadable
    for (const d of ents) {
      if (!d.isDirectory() && !d.isSymbolicLink()) continue;
      const file = join(r.dir, d.name, 'SKILL.md');
      let st;
      try { st = statSync(file); } catch { continue; } // missing, or a broken link
      if (!st.isFile()) continue;
      out.push({ name: r.prefix + d.name, folder: d.name, file, source: r.source, mtimeMs: st.mtimeMs, size: st.size });
    }
  }
  return out;
}

function runWorkers(jobs) {
  if (!jobs.length) return Promise.resolve([]);
  const n = Math.max(1, Math.min(cpus().length - 1, 8, Math.ceil(jobs.length / 120)));
  const chunks = Array.from({ length: n }, (_, i) => jobs.filter((_, j) => j % n === i));
  return Promise.all(chunks.map((chunk) => new Promise((res, rej) => {
    const w = new Worker(WORKER, { workerData: chunk });
    w.once('message', res);
    w.once('error', rej);
  }))).then((parts) => parts.flat());
}

export async function scanAll(home, cacheFile, extraRoots = [], roots = skillRoots(home)) {
  const entries = listSkills(roots);
  const have = new Set(entries.map((e) => e.name));
  for (const e of listSkills(extraRoots)) if (!have.has(e.name)) entries.push(e);
  let cache = {};
  if (cacheFile && existsSync(cacheFile)) { try { cache = JSON.parse(readFileSync(cacheFile, 'utf8')); } catch {} }
  if (cache.__v !== CACHE_VERSION) cache = {};
  const hits = [], todo = [];
  for (const e of entries) {
    const c = cache[e.file];
    if (c && c.mtimeMs === e.mtimeMs && c.size === e.size && c.rec.name === e.name) hits.push(c.rec);
    else todo.push(e);
  }
  const parsedAll = await runWorkers(todo);
  // a skill that can't be read (permissions, a locked file, a folder called SKILL.md) is left out
  // and reported, so one bad folder never stops the build or the session-start refresh
  const skipped = parsedAll.filter((r) => r.error).map((r) => ({ name: r.name, file: r.file, error: r.error }));
  const fresh = parsedAll.filter((r) => !r.error);
  const next = { __v: CACHE_VERSION };
  for (const r of [...hits, ...fresh]) next[r.file] = { mtimeMs: r.mtimeMs, size: r.size, rec: r };
  if (cacheFile) { try { writeAtomic(cacheFile, JSON.stringify(next)); } catch { /* the cache is only a speed-up */ } }
  return { recs: [...hits, ...fresh].sort((a, b) => a.name.localeCompare(b.name)), cached: hits.length, parsed: fresh.length, skipped };
}
