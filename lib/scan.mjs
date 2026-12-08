// Finds every installed skill and parses it in parallel worker threads, with an mtime cache
// so a rebuild only re-reads skills that changed.
import { Worker } from 'node:worker_threads';
import { readdirSync, readFileSync, statSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';

const CACHE_VERSION = 2; // bump when tokenizer or record shape changes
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
    if (!existsSync(r.dir)) continue;
    for (const d of readdirSync(r.dir, { withFileTypes: true })) {
      if (!d.isDirectory() && !d.isSymbolicLink()) continue;
      const file = join(r.dir, d.name, 'SKILL.md');
      if (!existsSync(file)) continue;
      const st = statSync(file);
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

export async function scanAll(home, cacheFile, extraRoots = []) {
  const entries = listSkills(skillRoots(home));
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
  const fresh = await runWorkers(todo);
  const next = { __v: CACHE_VERSION };
  for (const r of [...hits, ...fresh]) next[r.file] = { mtimeMs: r.mtimeMs, size: r.size, rec: r };
  if (cacheFile) { mkdirSync(dirname(cacheFile), { recursive: true }); writeFileSync(cacheFile, JSON.stringify(next)); }
  return { recs: [...hits, ...fresh].sort((a, b) => a.name.localeCompare(b.name)), cached: hits.length, parsed: fresh.length };
}
