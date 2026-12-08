// Turns raw skill records into a tree: exact and near duplicates, merged sources,
// section/subsection placement, clustering of leftovers, and pinned skills.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { SECTIONS, PREFIX_RULES } from './taxonomy.mjs';
import { similarity, candidatePairs } from './minhash.mjs';
import { stem } from './text.mjs';

const PACK_PREFIX = /^(ecc|openmontage|hyperframes|ui-ux-pro-max-skill|impeccable|career-ops|caveman|gsd-core|ponytail|claude-mem)-/;

function readJSON(f, dflt) { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return dflt; } }

export function loadUsage(home) {
  const j = readJSON(join(home, '.claude.json'), {});
  const u = {};
  for (const [k, v] of Object.entries(j.skillUsage || {})) u[k] = v.usageCount || 0;
  return u;
}

function canonScore(r, usage) {
  return (r.latin ? 1000 : 0) + (usage[r.name] || 0) * 50 + (/-\d+$/.test(r.folder) ? 0 : 120)
    + (PACK_PREFIX.test(r.folder) ? 0 : 60) + (r.source === 'user' ? 10 : 0) - r.name.length;
}

class UnionFind {
  constructor(n) { this.p = Array.from({ length: n }, (_, i) => i); }
  find(x) { while (this.p[x] !== x) x = this.p[x] = this.p[this.p[x]]; return x; }
  union(a, b) { this.p[this.find(a)] = this.find(b); }
}

export function analyze(recs, { home, usage = {}, merged = {}, pins = [], nearDup = 0.62 } = {}) {
  recs = recs.filter((r) => !r.error);
  const byName = new Map(recs.map((r) => [r.name, r]));

  // 1. exact duplicates (same normalized body)
  const groups = new Map();
  for (const r of recs) (groups.get(r.hash) || groups.set(r.hash, []).get(r.hash)).push(r);
  const reps = [];
  for (const g of groups.values()) {
    g.sort((a, b) => canonScore(b, usage) - canonScore(a, usage));
    const [c, ...rest] = g;
    c.dups = rest.map((x) => x.name);
    for (const x of rest) x.dupOf = c.name;
    reps.push(c);
  }

  // 2. near duplicates among representatives (MinHash + LSH, verified)
  const uf = new UnionFind(reps.length);
  const simEdges = [];
  for (const [i, j] of candidatePairs(reps.map((r) => r.sig))) {
    const s = similarity(reps[i].sig, reps[j].sig);
    if (s >= nearDup) { uf.union(i, j); simEdges.push([reps[i].name, reps[j].name, +s.toFixed(2)]); }
  }
  const nearGroups = new Map();
  reps.forEach((r, i) => (nearGroups.get(uf.find(i)) || nearGroups.set(uf.find(i), []).get(uf.find(i))).push(r));
  const canon = [];
  for (const g of nearGroups.values()) {
    g.sort((a, b) => canonScore(b, usage) - canonScore(a, usage));
    const [c, ...rest] = g;
    c.alts = rest.map((x) => x.name);
    for (const x of rest) x.altOf = c.name;
    canon.push(c);
  }

  // 3. merged r-skills absorb their sources (and the sources' duplicates)
  for (const [rname, sources] of Object.entries(merged)) {
    if (!byName.has(rname)) continue;
    for (const s of sources) {
      const r = byName.get(s);
      if (!r || r.name === rname) continue;
      for (const n of [r.name, ...(r.dups || []), ...(r.alts || [])]) {
        const x = byName.get(n);
        if (x && x.name !== rname) x.mergedInto = rname;
      }
    }
  }
  const leaves = canon.filter((r) => !r.mergedInto && !r.flags.dmi);

  // 4. placement
  const df = new Map();
  for (const r of leaves) for (const t of new Set([...r.toks.name, ...r.toks.desc])) df.set(t, (df.get(t) || 0) + 1);
  const idf = (t) => Math.log(1 + leaves.length / (1 + (df.get(t) || 0)));
  const subKw = [];
  for (const s of SECTIONS) for (const [sub, kws] of Object.entries(s.subs)) {
    subKw.push({ section: s.id, sub, kws: new Set(kws.flatMap((k) => k.toLowerCase().split(/\s+/)).map(stem)) });
  }
  for (const r of leaves) {
    const name = new Set(r.toks.name), desc = new Set(r.latin ? r.toks.desc : []), body = new Set(r.latin ? r.toks.body : []);
    const forced = PREFIX_RULES.find(([re]) => re.test(r.folder))?.[1];
    let best = null;
    for (const k of subKw) {
      if (forced && k.section !== forced) continue;
      let s = 0;
      for (const t of k.kws) s += idf(t) * ((name.has(t) ? 4 : 0) + (desc.has(t) ? 2 : 0) + (body.has(t) ? 0.35 : 0));
      if (!best || s > best.s) best = { ...k, s };
    }
    if (best && (best.s >= 4 || forced)) { r.section = best.section; r.sub = best.sub; r.score = +best.s.toFixed(2); }
  }
  // pack copies like ecc-foo-2 follow foo when foo is placed
  for (const r of leaves) {
    const base = r.folder.replace(PACK_PREFIX, '').replace(/-\d+$/, '');
    const b = byName.get(base);
    if (b && b !== r && b.section && (!r.section || (r.score || 0) < 8)) { r.section = b.section; r.sub = b.sub; }
  }

  // 5. leftovers: agglomerative clustering (average link, cosine on tf-idf) into misc
  const left = leaves.filter((r) => !r.section);
  const vec = left.map((r) => {
    const v = new Map();
    for (const t of [...r.toks.name, ...r.toks.name, ...(r.latin ? r.toks.desc : [])]) v.set(t, (v.get(t) || 0) + idf(t));
    let n = 0; for (const x of v.values()) n += x * x; n = Math.sqrt(n) || 1;
    for (const [t, x] of v) v.set(t, x / n);
    return v;
  });
  const cos = (a, b) => { let s = 0; for (const [t, x] of a) { const y = b.get(t); if (y) s += x * y; } return s; };
  // similarity matrix once, then Lance-Williams average-link updates: O(n^3) arithmetic, no re-scoring
  const n = left.length;
  const S = Array.from({ length: n }, () => new Float32Array(n));
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) S[i][j] = S[j][i] = cos(vec[i], vec[j]);
  const members = left.map((_, i) => [i]);
  const alive = new Set(members.keys());
  for (;;) {
    let bi = -1, bj = -1, bs = 0.22;
    for (const i of alive) for (const j of alive) if (j > i && S[i][j] > bs) { bs = S[i][j]; bi = i; bj = j; }
    if (bi < 0) break;
    const a = members[bi].length, b = members[bj].length;
    for (const k of alive) if (k !== bi && k !== bj) S[bi][k] = S[k][bi] = (a * S[bi][k] + b * S[bj][k]) / (a + b);
    members[bi] = members[bi].concat(members[bj]);
    alive.delete(bj);
  }
  const clusters = [...alive].map((i) => members[i]);
  const auto = {};
  for (const c of clusters) {
    let label = 'other';
    if (c.length > 1) {
      const sum = new Map();
      for (const i of c) for (const [t, x] of vec[i]) sum.set(t, (sum.get(t) || 0) + x);
      label = [...sum].filter(([t]) => !/^(ecc|openmontage|hyperframes|claude|gsd|core)$/.test(t))
        .sort((a, b) => b[1] - a[1]).slice(0, 2).map(([t]) => t).join('-') || 'other';
    }
    for (const i of c) { left[i].section = 'misc'; left[i].sub = label; }
    auto[label] = (auto[label] || 0) + c.length;
  }

  // 6. duplicates inherit placement from their canonical
  for (const r of recs) {
    const c = byName.get(r.mergedInto || r.altOf || r.dupOf);
    if (c && !r.section) { r.section = c.section; r.sub = c.sub; }
  }

  // 7. pins: skills that must stay listed
  const pinSet = new Set(pins.filter((p) => byName.has(p)));
  for (const r of recs) {
    if (r.flags.fork || r.flags.hooks || r.flags.agent) { pinSet.add(r.name); r.pinReason = 'frontmatter'; }
    if ((usage[r.name] || 0) >= 3 && !r.dupOf) { pinSet.add(r.name); r.pinReason ||= 'usage'; }
  }
  for (const p of pinSet) { const r = byName.get(p); if (r) { r.pinned = true; r.pinReason ||= 'named'; } }

  return { recs, leaves, byName, simEdges, auto, pins: [...pinSet].sort() };
}

// Names the user's CLAUDE.md points at (`name` or /name) stay listed.
export function pinsFromClaudeMd(home, names) {
  const f = join(home, '.claude', 'CLAUDE.md');
  if (!existsSync(f)) return [];
  const src = readFileSync(f, 'utf8');
  const hits = new Set();
  for (const m of src.matchAll(/`\/?([a-z0-9][a-z0-9:-]{3,})`|(?:^|\s)\/([a-z0-9][a-z0-9-]{3,})/gim)) {
    const n = (m[1] || m[2]).toLowerCase();
    if (names.has(n)) hits.add(n);
  }
  return [...hits];
}
