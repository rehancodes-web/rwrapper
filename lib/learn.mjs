// Learns from your own Claude Code sessions, locally. Reads ~/.claude/projects/**/*.jsonl, splits them
// into turns (one typed prompt and everything up to the next), and for each turn records what the hook
// guessed and which skills actually got used (a Skill call or a Read of a SKILL.md). From that it scores
// the hook, learns aliases (your words for a skill the index missed), suggests a threshold and points
// at listed skills you never use. Stores only skill names and stemmed words, never prompts.
import { createReadStream, readdirSync, statSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join, basename, dirname } from 'node:path';
import { tokenize } from './text.mjs';
import { route, isMachineMessage } from './route.mjs';
import { prefixLengths } from './bm25.mjs';

const GUESS = /\[rwrapper\] Likely skill for this task: (\S+) \(hub/;
const SECOND = /Close second: (\S+) →/;
const SKILL_READ = /[\\/]skills[\\/]([^\\/]+)[\\/]SKILL\.md$/i;
const COMMAND = /<command-name>\/?([^<\s]+)<\/command-name>/;
const ARGS = /<command-args>([\s\S]*?)<\/command-args>/;

export function transcriptFiles(home, days) {
  const root = join(home, '.claude', 'projects');
  if (!existsSync(root)) return [];
  const since = Date.now() - days * 864e5;
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const f = join(d, e.name);
      if (e.isDirectory()) walk(f);
      else if (e.name.endsWith('.jsonl')) { try { if (statSync(f).mtimeMs >= since) out.push(f); } catch {} }
    }
  };
  walk(root);
  return out;
}

const textOf = (content) => typeof content === 'string' ? content
  : Array.isArray(content) && !content.some((c) => c.type === 'tool_result')
    ? content.filter((c) => c.type === 'text').map((c) => c.text).join('\n') : null;

// One file → turns. Lines are filtered by substring before parsing, so the big blobs are skipped cheaply.
export async function readTurns(file, resolve) {
  const turns = [];
  let cur = null;
  const rl = createInterface({ input: createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
  for await (const line of rl) {
    const isUser = line.includes('"type":"user"');
    const isHook = line.includes('hook_additional_context');
    const isTool = line.includes('"type":"tool_use"');
    if (!isUser && !isHook && !isTool) continue;
    let j;
    try { j = JSON.parse(line); } catch { continue; }
    if (j.isSidechain) continue;
    if (j.type === 'user' && j.message?.role === 'user' && !j.isMeta) {
      const t = textOf(j.message.content);
      if (t == null || !t.trim() || isMachineMessage(t) || t.startsWith('<local-command') || t.includes('<system-reminder>') && !t.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim()) continue;
      const cmd = t.match(COMMAND);
      const manual = cmd ? resolve(cmd[1]) : null;
      if (cmd && !manual) continue; // /model, /compact and the like are not tasks
      const text = cmd ? (t.match(ARGS)?.[1] || '').trim() : t.trim();
      cur = { toks: tokenize(text), chars: text.length, ts: j.timestamp, guess: null, second: null, used: new Set(), manual };
      if (manual) cur.used.add(manual);
      turns.push(cur);
    } else if (j.type === 'attachment' && j.attachment?.type === 'hook_additional_context' && cur) {
      const c = [].concat(j.attachment.content || []).join('\n');
      const g = c.match(GUESS);
      if (g) { cur.guess = g[1]; cur.second = c.match(SECOND)?.[1] || null; }
    } else if (j.type === 'assistant' && cur) {
      for (const c of j.message?.content || []) {
        if (c.type !== 'tool_use') continue;
        let n = null;
        if (c.name === 'Skill') n = resolve(c.input?.skill || c.input?.command || '');
        else if (c.name === 'Read') { const m = String(c.input?.file_path || '').match(SKILL_READ); if (m) n = resolve(m[1], c.input.file_path); }
        if (n) cur.used.add(n);
      }
    }
  }
  return turns;
}

// Map a skill name, folder or path from a transcript onto a leaf name in route.json.
export function resolver(rt) {
  const byName = new Map(), byPath = new Map(), byFolder = new Map();
  const norm = (p) => p.replace(/\\/g, '/').toLowerCase();
  for (const d of rt.docs) {
    byName.set(d.n.toLowerCase(), d.n);
    byPath.set(norm(d.p), d.n);
    const folder = basename(dirname(d.p)).toLowerCase();
    if (!byFolder.has(folder)) byFolder.set(folder, d.n);
  }
  return (name, path) => {
    if (path && byPath.has(norm(path))) return byPath.get(norm(path));
    const k = String(name).toLowerCase();
    return byName.get(k) || byName.get(k.split(':').pop()) || byFolder.get(k.split(':').pop()) || null;
  };
}

// Adds learned alias terms to a copy of the index in memory, for scoring without a rebuild.
export function withAliases(rt, aliases, w = 1.5) {
  const idx = new Map(rt.docs.map((d, i) => [d.n, i]));
  const post = Object.assign(Object.create(null), rt.ix.post);
  for (const [n, terms] of Object.entries(aliases)) {
    const i = idx.get(n);
    if (i == null) continue;
    for (const t of terms) post[t] = [...(post[t] || []).filter(([x]) => x !== i), [i, w]];
  }
  return { ...rt, ix: { ...rt.ix, post, prefixLengths: prefixLengths(Object.keys(post)) } };
}

// Score every prompt once (threshold 0), then sweep thresholds over the numbers.
function replayRows(turns, rt, dens) {
  return turns.map((u) => {
    const r = route(u.toks, rt, { minScore: 0, k: 1, ...dens });
    return { r, used: u.used, ok: !!r?.confident && u.used.has(r.hits[0].n) };
  });
}
function score(rows, t) {
  let tp = 0, fp = 0, quiet = 0;
  for (const { r, used, ok } of rows) {
    if (r?.confident && r.hits[0].score >= t) (ok ? tp++ : fp++);
    else if (used.size) quiet++;
  }
  return { tp, fp, quiet, precision: tp + fp ? tp / (tp + fp) : 0 };
}

export function learnAliases(turns, rt, { maxPerSkill = 12, minCount = 2, maxSkillsPerTerm = 2 } = {}) {
  const dfCap = rt.ix.N * 0.05;
  const counts = new Map(); // skill -> term -> n
  for (const u of turns) {
    if (!u.used.size || u.chars > 400) continue;
    const top = route(u.toks, rt, { minScore: 0, k: 1 })?.hits?.[0];
    const terms = [...new Set(u.toks)].filter((t) => t.length >= 3 && (rt.ix.post[t]?.length || 0) <= dfCap);
    for (const n of u.used) {
      if (top?.n === n && top.score >= 13) continue; // already found, nothing to learn
      const m = counts.get(n) || counts.set(n, new Map()).get(n);
      for (const t of terms) m.set(t, (m.get(t) || 0) + 1);
    }
  }
  const owners = new Map();
  for (const [n, m] of counts) for (const [t, c] of m) if (c >= minCount) owners.set(t, (owners.get(t) || 0) + 1);
  const aliases = {};
  for (const [n, m] of counts) {
    const keep = [...m].filter(([t, c]) => c >= minCount && owners.get(t) <= maxSkillsPerTerm).sort((a, b) => b[1] - a[1]).slice(0, maxPerSkill).map(([t]) => t);
    if (keep.length) aliases[n] = keep;
  }
  return aliases;
}

export async function learn({ home, out, rt, manifest, days = 90, currentMin = 13, minCoverage, minDensity }) {
  const resolve = resolver(rt);
  const files = transcriptFiles(home, days);
  const cacheFile = out && join(out, 'learn-cache.json');
  let cache = {};
  if (cacheFile && existsSync(cacheFile)) { try { cache = JSON.parse(readFileSync(cacheFile, 'utf8')); } catch {} }
  if (cache.__v !== 1 || cache.__docs !== rt.docs.length) cache = { __v: 1, __docs: rt.docs.length };
  const turns = [];
  let parsed = 0;
  for (const f of files) {
    const st = statSync(f);
    let rows = cache[f]?.mtimeMs === st.mtimeMs && cache[f]?.size === st.size ? cache[f].turns : null;
    if (!rows) { parsed++; rows = (await readTurns(f, resolve)).map((u) => ({ ...u, used: [...u.used] })); cache[f] = { mtimeMs: st.mtimeMs, size: st.size, turns: rows }; }
    turns.push(...rows.map((u) => ({ ...u, used: new Set(u.used) })));
  }
  for (const k of Object.keys(cache)) if (!k.startsWith('__') && !files.includes(k)) delete cache[k];
  if (cacheFile) writeFileSync(cacheFile, JSON.stringify(cache));
  turns.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));

  const routed = turns.filter((u) => u.guess);
  const followed = routed.filter((u) => u.used.has(u.guess) || (u.second && u.used.has(u.second)));
  const usage = new Map();
  for (const u of turns) for (const n of u.used) usage.set(n, (usage.get(n) || 0) + 1);

  // threshold: most right guesses with at most 1 in 5 wrong, replayed on your prompts with today's index
  const sweep = [];
  const dens = Object.fromEntries(Object.entries({ minCoverage, minDensity }).filter(([, v]) => v != null));
  const rows = replayRows(turns, rt, dens);
  for (let t = 5; t <= 40; t++) sweep.push({ t, ...score(rows, t) });
  const now = sweep.find((s) => s.t === currentMin) || score(rows, currentMin);
  // "wrong" here only means no skill got used after the hook spoke, so it is a noisy label. Only suggest a
  // new threshold with enough real hits behind it, and only when it keeps at least 90% of today's hits.
  const MIN_EVIDENCE = 10;
  const enough = rows.filter((x) => x.ok).length >= MIN_EVIDENCE;
  const better = sweep.filter((s) => s.tp >= now.tp * 0.9 && s.fp < now.fp);
  const best = enough && better.length ? better.reduce((a, b) => (b.fp < a.fp ? b : a)) : now;
  const evidence = { hits: rows.filter((x) => x.ok).length, needed: MIN_EVIDENCE };

  // aliases: learned on the older 80% of turns, checked on the newest 20% so the gain is not circular
  const cut = Math.floor(turns.length * 0.8);
  const trainAliases = learnAliases(turns.slice(0, cut), rt);
  const hold = turns.slice(cut).filter((u) => u.used.size);
  const top3 = (r, u) => (route(u.toks, r, { minScore: 0, k: 3 })?.hits || []).some((h) => u.used.has(h.n));
  const holdout = { n: hold.length, before: hold.filter((u) => top3(rt, u)).length, after: 0 };
  const aug = withAliases(rt, trainAliases);
  holdout.after = hold.filter((u) => top3(aug, u)).length;
  const aliases = holdout.after >= holdout.before ? learnAliases(turns, rt) : {};
  holdout.kept = holdout.after >= holdout.before;

  const pins = manifest?.pins || [];
  const unusedPins = pins.filter((p) => !usage.has(p) && rt.docs.some((d) => d.n === p));
  return {
    days, files: files.length, parsed, turns: turns.length, withSkill: turns.filter((u) => u.used.size).length,
    hook: { routed: routed.length, followed: followed.length, ignored: routed.length - followed.length,
      missed: turns.filter((u) => !u.guess && u.used.size && !u.manual).length },
    replay: { current: now, suggested: best, sweep, evidence },
    holdout, aliases, aliasCount: Object.values(aliases).reduce((a, x) => a + x.length, 0),
    usedSkills: usage.size, neverUsed: rt.docs.length - usage.size,
    top: [...usage].sort((a, b) => b[1] - a[1]).slice(0, 10), unusedPins,
  };
}
