// Learns the weights in lib/rank.mjs from the tuning half of scripts/trigger-eval.mjs: for each request,
// push the skill it was written for above the other 59 that share words with it. Prints the weights and
// a four-fold check (every request is scored by weights that never saw its skill). Never touches the
// reported half.
//   node scripts/train-rank.mjs [--out <rwrapper folder>]
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { halfOf, triggerSet, jobSet, withoutQuotes, creditMerged } from './trigger-eval.mjs';
import { analyze } from '../lib/analyze.mjs';
import { routeIndex } from '../lib/compile.mjs';
import { poolFor } from '../lib/route.mjs';
import { FEATURES, featuresOf } from '../lib/rank.mjs';

const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : process.argv[i + 1]; };
const out = arg('--out', join(homedir(), '.claude', 'rwrapper'));
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const J = (f) => JSON.parse(readFileSync(f, 'utf8'));
const recs = Object.values(J(join(out, 'cache.json'))).map((x) => x?.rec).filter(Boolean);
const quotes = triggerSet(recs), jobs = jobSet(recs);
const merged = J(join(root, 'branches', 'website', 'merged.json'));
creditMerged([...quotes, ...jobs], analyze(recs.map((r) => ({ ...r })), { merged }).recs);
const rt = routeIndex(analyze(withoutQuotes(recs, [...quotes, ...jobs]), { merged }));

const rows = [];
for (const [kind, set] of [['quoted', quotes], ['jobs', jobs]]) for (const c of set) {
  const name = [...c.want][0];
  if (halfOf(name) !== 'dev') continue;
  const { pool } = poolFor(c.q, rt);
  rows.push({ kind, x: featuresOf(pool), y: pool.map((h) => (c.want.has(h.n) ? 1 : 0)), fold: createHash('md5').update(name).digest()[0] % 4 });
}

// test/prompts.json are whole prompts like people type, and were always a tuning set. test/heldout.json is not
const copyOf = (n, w) => new RegExp('^([a-z0-9]+-)?' + w.replace(/[^a-z0-9-]/g, '') + '(-\\d+)?$').test(n); // a pack's renamed copy
for (const [p, want] of J(join(root, 'test', 'prompts.json'))) {
  const { pool } = poolFor(p, rt);
  const ok = (h) => want.some((w) => w === h.n || copyOf(h.n, w) || w === `sub:${h.s}/${h.u}`);
  rows.push({ kind: 'typed', x: featuresOf(pool), y: pool.map((h) => (ok(h) ? 1 : 0)), fold: createHash('md5').update(p).digest()[0] % 4 });
}

// softmax over each pool, a small pull to zero, Adam. quoted requests read like real prompts and there
// are few of them, so each counts three times
const F = FEATURES.length;
const dot = (w, x) => { let s = 0; for (let j = 0; j < F; j++) s += w[j] * x[j]; return s; };
// START is the hand-made blend this replaced. the pull is towards it, not to zero: job lists don't read
// like typed prompts, so the weights only move away from it where the evidence is strong
const START = FEATURES.map((f) => ({ bm: 4.2, shelf: 1.8 })[f] || 0);
const PULL = Number(arg('--pull', 0.02));
function fit(set, { steps = 300, l2 = PULL, lr = 0.03 } = {}) {
  const use = set.filter((r) => r.y.includes(1)), w = Float64Array.from(START), m = new Float64Array(F), v = new Float64Array(F);
  for (let e = 1; e <= steps; e++) {
    const g = new Float64Array(F);
    for (const r of use) {
      const s = r.x.map((x) => dot(w, x)), top = Math.max(...s), p = s.map((z) => Math.exp(z - top));
      const z = p.reduce((a, b) => a + b), n = r.y.reduce((a, b) => a + b);
      r.x.forEach((x, i) => { const d = (r.kind === 'jobs' ? 1 : 3) * (p[i] / z - r.y[i] / n); for (let j = 0; j < F; j++) g[j] += d * x[j]; });
    }
    for (let j = 0; j < F; j++) {
      const gj = g[j] / use.length + l2 * (w[j] - START[j]);
      m[j] = 0.9 * m[j] + 0.1 * gj; v[j] = 0.99 * v[j] + 0.01 * gj * gj;
      w[j] -= lr * (m[j] / (1 - 0.9 ** e)) / (Math.sqrt(v[j] / (1 - 0.99 ** e)) + 1e-8);
    }
  }
  return [...w].map((x) => +x.toFixed(2));
}
const at = (set, w) => {
  const pos = set.map((r) => { const s = r.x.map((x, i) => [dot(w(r), x), i]).sort((a, b) => b[0] - a[0]); return s.findIndex(([, i]) => r.y[i]); });
  return [1, 3, 5].map((k) => `top ${k} ${(100 * pos.filter((p) => p >= 0 && p < k).length / pos.length).toFixed(1)}%`).join(' · ');
};
const folds = [0, 1, 2, 3].map((f) => fit(rows.filter((r) => r.fold !== f)));

for (const kind of ['quoted', 'typed', 'jobs']) {
  const set = rows.filter((r) => r.kind === kind);
  console.log(`${kind} (${set.length})\n  hand-made blend  ${at(set, () => START)}\n  learned, 4-fold  ${at(set, (r) => folds[r.fold])}`);
}
console.log('\nFEATURES ' + FEATURES.join(', ') + '\nWEIGHTS  [' + fit(rows).join(', ') + ']');
