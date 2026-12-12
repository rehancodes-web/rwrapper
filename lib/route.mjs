// UserPromptSubmit hook: BM25F over the skill index, no model call. Speaks only when confident,
// and then in one short line, so a routed turn costs ~40 tokens and an unrouted one costs 0.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tokenize, safeName, safePath } from './text.mjs';
import { prefixLengths, search } from './bm25.mjs';
import { loadConfig } from './config.mjs';
import { jobContext } from './jobs.mjs';
import { findFlow, loadFlow, current, flowText } from './flow.mjs';

export function loadRoute(out) {
  return JSON.parse(readFileSync(join(out, 'route.json'), 'utf8'));
}

// Indexes built by older releases lack the length table. Derive it once per loaded vocabulary.
const legacyLengths = new WeakMap();
function lengthsFor(ix) {
  if (ix.prefixLengths) return ix.prefixLengths;
  if (!legacyLengths.has(ix.post)) legacyLengths.set(ix.post, prefixLengths(Object.keys(ix.post)));
  return legacyLengths.get(ix.post);
}

// Priors on top of BM25: curated r-skills that absorbed several sources rank up, skills whose
// text is not English rank down (Claude reads them less reliably).
const prior = (d) => (d.l ? 1 : 0.8) * (1 + 0.04 * Math.min(d.m || 0, 8));

// 13 measured on test/prompts.json vs test/negatives.json: meta prompts like "push it" top out near 12,
// real tasks mostly score 14-38. Override with RWRAPPER_MIN_SCORE.
export const MIN_SCORE = Number(process.env.RWRAPPER_MIN_SCORE) || 13;

// Long prompts (pasted briefs, logs) pile up BM25 score on a few common words, so a confident match
// also needs density: enough of the prompt's words matched (coverage) and enough score per word.
// Measured on 2,282 real prompts with rwrapper learn: wrong fires fell from 630 to about 100.
export const MIN_COVERAGE = 0.3, MIN_DENSITY = 1;

// One rare word can pull in a lone skill from the wrong shelf ("jira" in "build an mcp tool that
// queries our jira"), while the right shelf has several good matches just below it. A shelf scores by
// its best three matches (1, 1/2, 1/4), and a skill ranks by a blend of its own score and its shelf's.
// The score itself is untouched, so the confidence thresholds below mean what they did
export const SHELF = process.env.RWRAPPER_SHELF ? Number(process.env.RWRAPPER_SHELF) : 0.3;
export function shelfRank(pool, w = SHELF) {
  if (!w) return pool;
  const best = new Map();
  for (const h of pool) { const key = h.s + '/' + h.u; const l = best.get(key) || []; if (l.length < 3) l.push(h.score); best.set(key, l); }
  const shelf = (h) => { const l = best.get(h.s + '/' + h.u); return (l[0] + (l[1] || 0) / 2 + (l[2] || 0) / 4) / 1.75; };
  return pool.map((h) => ({ h, r: (1 - w) * h.score + w * shelf(h) })).sort((x, y) => y.r - x.r).map((x) => x.h);
}

export function route(prompt, rt, { minScore = MIN_SCORE, minTerms = 2, k = 3, minCoverage = MIN_COVERAGE, minDensity = MIN_DENSITY } = {}) {
  // compounds the index has never seen ("dockerfile", "nextjs14") fall back to their longest known prefix
  const q = (Array.isArray(prompt) ? prompt : tokenize(prompt)).map((t) => {
    if (t.length < 7 || Object.hasOwn(rt.ix.post, t)) return t;
    for (const n of lengthsFor(rt.ix)) {
      if (n >= t.length) continue;
      const prefix = t.slice(0, n);
      if (Object.hasOwn(rt.ix.post, prefix)) return prefix;
    }
    return t;
  });
  if (q.length < 2) return null;
  const pool = search(rt.ix, q, 60)
    .map((h) => ({ ...rt.docs[h.i], score: +(h.s * prior(rt.docs[h.i])).toFixed(2), terms: h.m }))
    .sort((x, y) => y.score - x.score);
  const hits = shelfRank(pool, SHELF).slice(0, k);
  const top = hits[0];
  const n = new Set(q).size;
  const confident = !!top && top.score >= minScore && top.terms >= minTerms && top.terms / n >= minCoverage && top.score / n >= minDensity;
  return { hits, confident, coverage: top ? +(top.terms / n).toFixed(2) : 0, density: top ? +(top.score / n).toFixed(2) : 0 };
}

export function hookText(res) {
  const [a, b] = res.hits;
  // names and paths come from skill folders anyone can publish, so only plain characters get through
  let t = `[rwrapper] Likely skill for this task: ${safeName(a.n)} (hub ${safeName(a.h)}). Read ${safePath(a.p)} and follow it if it fits.`;
  if (b && b.score > a.score * 0.8) t += ` Close second: ${safeName(b.n)} → ${safePath(b.p)}.`;
  return t;
}

// Subagent hand-backs and background-task notifications reach UserPromptSubmit like typed
// prompts. They are reports, not tasks, so routing them only adds noise.
export function isMachineMessage(prompt) {
  const head = prompt.slice(0, 400);
  return /<agent-message\b|<task-notification>|^\s*Another Claude session sent a message|^\s*\[SYSTEM NOTIFICATION/i.test(head);
}

// A project with a running playbook (.rwrapper/flow.json, see lib/flow.mjs) gets the stage it is on,
// whatever the prompt scores, because "ok next" or "looks good" carry no words to route on.
export function flowLine(cwd, rt, res) {
  try {
    const file = cwd && findFlow(cwd);
    if (!file) return null;
    const flow = loadFlow(file);
    const s = current(flow);
    const paths = {};
    if (s) for (const d of rt.docs) if (s.skills.includes(d.n)) paths[d.n] = d.p;
    const cmd = `node "${(process.argv[1] || 'rw.mjs').replace(/\\/g, '/')}"`;
    return flowText(flow, { paths, cmd, routedHub: res?.confident ? res.hits[0].h : null });
  } catch { return null; }
}

export function codexContext(prompt, rt, cfg) {
  if (!cfg.hook || prompt.startsWith('/') || isMachineMessage(prompt)) return '';
  const minScore = Number(process.env.RWRAPPER_MIN_SCORE) || cfg.minScore;
  return jobContext(prompt, rt, (part) => route(part, rt, { ...cfg, minScore }));
}

export async function runHook(out, { codex = false } = {}) {
  try {
    let raw = '';
    for await (const c of process.stdin) raw += c;
    const { prompt = '', cwd = '', hook_event_name } = JSON.parse(raw.replace(/^\uFEFF/, '').trim() || '{}');
    if (codex && hook_event_name !== 'UserPromptSubmit') return;
    if (!prompt || prompt.startsWith('/') || isMachineMessage(prompt)) return;
    const cfg = loadConfig(out);
    if (!cfg.hook) return;
    const minScore = Number(process.env.RWRAPPER_MIN_SCORE) || cfg.minScore;
    const rt = loadRoute(out);
    const res = codex ? null : route(prompt, rt, { minScore, minCoverage: cfg.minCoverage, minDensity: cfg.minDensity });
    const lines = [];
    const ft = codex ? codexContext(prompt, rt, cfg) : flowLine(cwd, rt, res);
    if (ft) lines.push(ft);
    if (!codex && res?.confident) lines.push(hookText(res));
    if (!lines.length) return;
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: lines.join('\n') } }));
  } catch (e) { if (process.env.RWRAPPER_DEBUG) console.error(e); /* fail open: never block a prompt */ }
}
