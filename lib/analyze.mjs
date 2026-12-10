// Turns raw skill records into a tree: exact and near duplicates, merged sources,
// section/subsection placement, clustering of leftovers, and pinned skills.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { SECTIONS, PREFIX_RULES } from './taxonomy.mjs';

// hubs follow the library: a leftover group this big gets its own hub, a built-in hub this small folds
export const AUTO_HUB_MIN = 6, FOLD_BELOW = 3, FOLD_FROM = 30, AUTO_HUB_MAX = 4;
export const ALSO_RATIO = 0.85;
export const KNN_K = 9, KNN_MIN_SIM = 0.18, KNN_AGREE = 0.6;
// words that run through many skills without naming a field
const GENERIC = new Set(['data', 'code', 'run', 'file', 'check', 'ask', 'through', 'block', 'project', 'report', 'path', 'full', 'first', 'includ', 'step', 'product', 'scan', 'build', 'creat', 'create', 'generat', 'generate', 'use', 'make', 'work', 'help', 'tool', 'guide', 'best', 'practic', 'pattern', 'core', 'skill', 'new', 'set', 'setup', 'manag', 'manage', 'support', 'base', 'simpl', 'quick', 'advanc', 'pro', 'helper', 'util', 'master', 'expert', 'kit', 'system', 'mode', 'flow', 'engine', 'builder', 'optimizer', 'level', 'time', 'risk', 'cli', 'type', 'format', 'rate', 'list', 'model', 'mod', 'api', 'app', 'service', 'agent', 'team', 'review', 'test', 'log', 'logs', 'user', 'analyzer', 'analyz', 'analysi', 'analysis', 'monitor', 'tracker', 'scanner']);
const PACK_WORDS = /^(ecc|gsd|bmad|openmontag|openmontage|hyperfram|hyperframes|claude|anthropic|caveman|ponytail|seedanc|seedance|impecc|impeccable|gstack|mem)$/;
import { similarity, candidatePairs } from './minhash.mjs';
import { stem, tokenize } from './text.mjs';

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

export function analyze(recs, { home, usage = {}, merged = {}, pins = [], nearDup = 0.62, alsoRatio = ALSO_RATIO } = {}) {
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
  const CORE = new Map(SECTIONS.filter((s) => s.core).map((s) => [s.id, [...new Set(s.core.map(stem))]]));
  for (const s of SECTIONS) for (const [sub, kws] of Object.entries(s.subs)) {
    subKw.push({ section: s.id, sub, kws: new Set(kws.flatMap((k) => k.toLowerCase().split(/\s+/)).map(stem)) });
  }
  for (const r of leaves) {
    const name = new Set(r.toks.name), desc = new Set(r.latin ? r.toks.desc : []), body = new Set(r.latin ? r.toks.body : []);
    const forced = PREFIX_RULES.find(([re]) => re.test(r.folder))?.[1];
    // score every branch, then each section as a whole: its best branch, half of the rest, and the
    // section's core words. a cloud forensics skill touches several security branches and one
    // DevOps branch, so security wins even when "kubernetes" alone would have pointed at DevOps
    const per = new Map();
    for (const k of subKw) {
      if (forced && k.section !== forced) continue;
      let s = 0, inName = 0, inDesc = 0;
      for (const t of k.kws) {
        s += idf(t) * ((name.has(t) ? 4 : 0) + (desc.has(t) ? 2 : 0) + (body.has(t) ? 0.35 : 0));
        if (name.has(t)) inName++; else if (desc.has(t)) inDesc++;
      }
      const e = per.get(k.section) || per.set(k.section, { best: null, rest: 0, inName: 0, inDesc: 0 }).get(k.section);
      if (s > 0) { if (!e.best || s > e.best.s) { if (e.best) e.rest += e.best.s; e.best = { ...k, s }; } else e.rest += s; }
      e.inName += inName; e.inDesc += inDesc;
    }
    let best = null, second = null;
    for (const [sec, e] of per) {
      if (!e.best) continue;
      let core = 0;
      for (const t of CORE.get(sec) || []) {
        const w = (name.has(t) ? 4 : 0) + (desc.has(t) ? 2 : 0) + (body.has(t) ? 0.35 : 0);
        if (w) { core += idf(t) * w; if (name.has(t)) e.inName++; else if (desc.has(t)) e.inDesc++; }
      }
      const total = e.best.s + 0.5 * e.rest + core;
      const cand = { ...e.best, s: e.best.s, total, inName: e.inName, inDesc: e.inDesc };
      if (!best || total > best.total) { second = best; best = cand; } else if (!second || total > second.total) second = cand;
    }
    // one stray description word ("screen" in a game skill) used to be enough to file a skill under a
    // hub. now it takes a keyword in the name or two in the description; the rest go to the leftover
    // clustering, where a field the taxonomy doesn't know can grow its own hub
    const strong = best && (best.inName > 0 || best.inDesc >= 2);
    if (best && ((best.total >= 4 && strong) || forced)) { r.section = best.section; r.sub = best.sub; r.score = +best.total.toFixed(2); r.forced = !!forced; }
    // a skill that fits two fields about as well (kubernetes pod security: security and DevOps) also
    // gets listed in the second hub, so it is there whichever hub Claude opens. the router still has
    // one home for it
    if (r.section && !forced && second && second.total >= 4 && second.total >= alsoRatio * best.total && (second.inName > 0 || second.inDesc >= 2)) r.also = { section: second.section, sub: second.sub };
  }
  // pack copies like ecc-foo-2 follow foo when foo is placed
  for (const r of leaves) {
    const base = r.folder.replace(PACK_PREFIX, '').replace(/-\d+$/, '');
    const b = byName.get(base);
    if (b && b !== r && b.section && (!r.section || (r.score || 0) < 8)) { r.section = b.section; r.sub = b.sub; }
  }

  // 4b. nearest neighbours: a skill no keyword placed goes where the skills most like it went.
  // keywords only know the words someone listed; neighbours know how each field actually writes
  // ("abusing-dpapi-for-credential-access" reads like the other red team skills even with no keyword)
  const tfidf = (r) => {
    const v = new Map();
    for (const t of [...r.toks.name, ...r.toks.name, ...(r.latin ? r.toks.desc : [])]) v.set(t, (v.get(t) || 0) + idf(t));
    let n = 0; for (const x of v.values()) n += x * x; n = Math.sqrt(n) || 1;
    for (const [t, x] of v) v.set(t, x / n);
    return v;
  };
  const cosv = (a, b) => { let s = 0; const [x, y] = a.size < b.size ? [a, b] : [b, a]; for (const [t, w] of x) { const u = y.get(t); if (u) s += w * u; } return s; };
  const placed = leaves.filter((r) => r.section && !r.forced);
  const unplaced = leaves.filter((r) => !r.section);
  if (placed.length >= 20 && unplaced.length) {
    const pv = placed.map(tfidf);
    // inverted index so each lookup only touches skills sharing a word
    const inv = new Map();
    pv.forEach((v, i) => { for (const t of v.keys()) (inv.get(t) || inv.set(t, []).get(t)).push(i); });
    for (const r of unplaced) {
      const v = tfidf(r), sims = new Map();
      for (const t of v.keys()) for (const i of inv.get(t) || []) if (!sims.has(i)) sims.set(i, cosv(v, pv[i]));
      const top = [...sims].sort((a, b) => b[1] - a[1]).slice(0, KNN_K).filter(([, s]) => s >= KNN_MIN_SIM);
      if (top.length < 2) continue;
      const vote = new Map();
      for (const [i, s] of top) { const p = placed[i], k = p.section + '\u0000' + p.sub; vote.set(k, (vote.get(k) || 0) + s); }
      const secVote = new Map();
      for (const [k, s] of vote) { const sec = k.split('\u0000')[0]; secVote.set(sec, (secVote.get(sec) || 0) + s); }
      const total = [...secVote.values()].reduce((a, b) => a + b, 0);
      const [sec, sv] = [...secVote].sort((a, b) => b[1] - a[1])[0];
      if (sv / total < KNN_AGREE) continue; // neighbours disagree: leave it for the leftover steps
      const sub = [...vote].filter(([k]) => k.startsWith(sec + '\u0000')).sort((a, b) => b[1] - a[1])[0][0].split('\u0000')[1];
      r.section = sec; r.sub = sub; r.score = 0; r.knn = +(sv / top.length).toFixed(2);
    }
  }

  // 5a. a field the taxonomy doesn't know: a word that runs through several leftovers and their names
  // ("game" in game-physics, game-juice, game-save-system...) becomes a hub of its own. placed skills
  // with that word in their name and only a weak placement come along (game-loop matched "loop")
  const autoSections = [];
  const taken = new Set([...SECTIONS.map((s) => s.hub), 'rmisc', ...byName.keys()]);
  const known = new Set(subKw.flatMap((k) => [...k.kws]));
  const fieldWord = (t) => /^[a-z][a-z0-9]{2,}$/.test(t) && !known.has(t) && !GENERIC.has(t) && !PACK_WORDS.test(t) && !verbish(t);
  const surfAll = new Map();
  for (const r of leaves) tokenize(r.folder.replace(/[-_]/g, ' ') + ' ' + (r.latin ? r.desc : ''), surfAll);
  const verbish = (t) => { const m = surfAll.get(t); if (!m) return false; let ing = 0, all = 0; for (const [w, n] of m) { all += n; if (/ing$/.test(w)) ing += n; } return ing / all > 0.5; };
  while (autoSections.length < AUTO_HUB_MAX) {
    // count what the hub would hold: leftovers with the word, plus placed skills named with it
    // a real new field is mostly skills that fit no built-in hub: words like "coding" sit in the names
    // of many well placed skills, so at least 60% of the group has to be leftovers
    const cnt = new Map(), inName = new Map(), loose = new Map();
    const add = (m, t) => m.set(t, (m.get(t) || 0) + 1);
    for (const r of leaves) {
      if (r.forced || (r.section && r.section.startsWith('auto-'))) continue;
      const words = new Set([...r.toks.name, ...(!r.section && r.latin ? r.toks.desc : [])]);
      for (const t of words) if (fieldWord(t)) { add(cnt, t); if (!r.section) add(loose, t); }
      for (const t of new Set(r.toks.name)) if (fieldWord(t)) add(inName, t);
    }
    const pick = [...cnt].filter(([t, n]) => n >= AUTO_HUB_MIN && (inName.get(t) || 0) >= 3 && (loose.get(t) || 0) >= Math.max(4, Math.ceil(n * 0.6)))
      .sort((x, y) => y[1] - x[1])[0];
    if (!pick) break;
    const t = pick[0], hub = 'r' + t;
    if (taken.has(hub)) break;
    taken.add(hub);
    const id = 'auto-' + t;
    const members = [];
    for (const r of leaves) {
      const has = r.toks.name.includes(t) || (r.latin && r.toks.desc.includes(t));
      const weak = !r.section || r.toks.name.includes(t);
      if (has && weak && !r.forced) { r.section = id; r.sub = t; members.push(r); }
    }
    // the words its own skills use most, so the hub's description and the router know the field
    const wc = new Map();
    const ok = (w) => w !== t && /^[a-z][a-z0-9]{2,}$/.test(w) && !GENERIC.has(w);
    // a word in a skill's name says more about the field than one in its description
    for (const r of members) {
      for (const w of new Set(r.toks.name)) if (ok(w)) wc.set(w, (wc.get(w) || 0) + 2);
      for (const w of new Set(r.latin ? r.toks.desc : [])) if (ok(w) && !r.toks.name.includes(w)) wc.set(w, (wc.get(w) || 0) + 1);
    }
    // show the words as people wrote them (physics, not physic)
    const surf = new Map();
    for (const r of members) tokenize(r.folder.replace(/[-_]/g, ' ') + ' ' + (r.desc || ''), surf);
    const say = (w) => { const m = surf.get(w); return m ? [...m].sort((x, y) => y[1] - x[1])[0][0] : w; };
    const kws = [t, ...[...wc].sort((x, y) => y[1] - x[1]).slice(0, 12).map(([w]) => say(w))];
    autoSections.push({ id, hub, label: t, verb: 'working on anything ' + t + ' related (' + kws.slice(1, 6).join(', ') + ')', subs: { [t]: kws }, auto: true });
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
    let label = 'other', words = [];
    if (c.length > 1) {
      const sum = new Map();
      for (const i of c) for (const [t, x] of vec[i]) sum.set(t, (sum.get(t) || 0) + x);
      words = [...sum].filter(([t]) => /^[a-z][a-z0-9]{1,24}$/.test(t) && !/^(ecc|openmontage|hyperframes|claude|gsd|core)$/.test(t)) // plain latin words only, never a run of CJK text
        .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
      label = words.slice(0, 2).join('-') || 'other';
    }
    for (const i of c) { left[i].section = 'misc'; left[i].sub = label; }
    auto[label] = (auto[label] || 0) + c.length;
  }

  // a built-in hub holding one or two skills only adds a hop and a listing line, so those skills
  // move into rmisc as a branch named after the hub's field
  const perSec = new Map();
  for (const r of leaves) if (r.section) perSec.set(r.section, (perSec.get(r.section) || 0) + 1);
  const folded = [];
  // under 30 skills every hub is small and the listing fits anyway, so nothing folds there
  for (const s of SECTIONS) {
    const k = perSec.get(s.id) || 0;
    if (!k || k >= FOLD_BELOW || leaves.length < FOLD_FROM) continue;
    folded.push(s.hub);
    for (const r of leaves) if (r.section === s.id) { r.section = 'misc'; r.sub = s.id; auto[s.id] = (auto[s.id] || 0) + 1; }
  }

  // 6. duplicates inherit placement from their canonical
  for (const r of recs) {
    const c = byName.get(r.mergedInto || r.altOf || r.dupOf);
    if (c && !r.section) { r.section = c.section; r.sub = c.sub; }
  }

  // 7. pins: skills that must stay listed
  const pinSet = new Set(pins.filter((p) => byName.has(p)));
  for (const r of recs) {
    // a skill whose frontmatter only works when invoked (fork, hooks, agent) stays listed. one that
    // came from a pack stays listed once you have used it; until then it waits behind its hub, which
    // says to run it with /name, so 25 packs don't push the listing past its budget
    const needsInvoke = r.flags.fork || r.flags.hooks || r.flags.agent;
    if (needsInvoke && (!fromPack(r) || (usage[r.name] || 0) >= 1)) { pinSet.add(r.name); r.pinReason = 'frontmatter'; }
    else if (needsInvoke) r.slashOnly = true;
    if ((usage[r.name] || 0) >= 3 && !r.dupOf) { pinSet.add(r.name); r.pinReason ||= 'usage'; }
  }
  for (const p of pinSet) { const r = byName.get(p); if (r) { r.pinned = true; r.pinReason ||= 'named'; } }

  return { recs, leaves, byName, simEdges, auto, autoSections, folded, pins: [...pinSet].sort() };
}

const fromPack = (r) => r.file && existsSync(join(dirname(r.file), '.rwrapper-pack.json'));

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
