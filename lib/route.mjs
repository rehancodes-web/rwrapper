// UserPromptSubmit hook: BM25F over the skill index, no model call. Speaks only when confident,
// and then in one short line, so a routed turn costs ~40 tokens and an unrouted one costs 0.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tokenize } from './text.mjs';
import { search } from './bm25.mjs';
import { loadConfig } from './config.mjs';

let cached = null;
export function loadRoute(out) {
  if (!cached) cached = JSON.parse(readFileSync(join(out, 'route.json'), 'utf8'));
  return cached;
}

// Priors on top of BM25: curated r-skills that absorbed several sources rank up, skills whose
// text is not English rank down (Claude reads them less reliably).
const prior = (d) => (d.l ? 1 : 0.8) * (1 + 0.04 * Math.min(d.m || 0, 8));

// 13 measured on test/prompts.json vs test/negatives.json: meta prompts like "push it" top out near 12,
// real tasks mostly score 14-38. Override with RWRAPPER_MIN_SCORE.
export const MIN_SCORE = Number(process.env.RWRAPPER_MIN_SCORE) || 13;

export function route(prompt, rt, { minScore = MIN_SCORE, minTerms = 2, k = 3 } = {}) {
  // compounds the index has never seen ("dockerfile", "nextjs14") fall back to their longest known prefix
  const q = tokenize(prompt).map((t) => {
    if (rt.ix.post[t] || t.length < 7) return t;
    for (let n = t.length - 1; n >= 5; n--) if (rt.ix.post[t.slice(0, n)]) return t.slice(0, n);
    return t;
  });
  if (q.length < 2) return null;
  const hits = search(rt.ix, q, 25)
    .map((h) => ({ ...rt.docs[h.i], score: +(h.s * prior(rt.docs[h.i])).toFixed(2), terms: h.m }))
    .sort((x, y) => y.score - x.score).slice(0, k);
  const top = hits[0];
  return { hits, confident: !!top && top.score >= minScore && top.terms >= minTerms };
}

export function hookText(res) {
  const [a, b] = res.hits;
  let t = `[rwrapper] Likely skill for this task: ${a.n} (hub ${a.h}). Read ${a.p} and follow it if it fits.`;
  if (b && b.score > a.score * 0.8) t += ` Close second: ${b.n} → ${b.p}.`;
  return t;
}

// Subagent hand-backs and background-task notifications reach UserPromptSubmit like typed
// prompts. They are reports, not tasks, so routing them only adds noise.
export function isMachineMessage(prompt) {
  const head = prompt.slice(0, 400);
  return /<agent-message\b|<task-notification>|^\s*Another Claude session sent a message|^\s*\[SYSTEM NOTIFICATION/i.test(head);
}

export async function runHook(out) {
  try {
    let raw = '';
    for await (const c of process.stdin) raw += c;
    const { prompt = '' } = JSON.parse(raw.replace(/^\uFEFF/, '').trim() || '{}');
    if (!prompt || prompt.startsWith('/') || isMachineMessage(prompt)) return;
    const cfg = loadConfig(out);
    if (!cfg.hook) return;
    const minScore = Number(process.env.RWRAPPER_MIN_SCORE) || cfg.minScore;
    const res = route(prompt, loadRoute(out), { minScore });
    if (!res?.confident) return;
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: hookText(res) } }));
  } catch { /* fail open: never block a prompt */ }
}
