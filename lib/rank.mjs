// Second step of routing. BM25 picks 60 skills that share words with the prompt, this puts them in
// order. BM25 only adds up words, so it can't tell "rotate kerberos keytabs" from a skill that says
// "rotate" five times: these features look at how much of the prompt a skill covers, whether the words
// sit next to each other and which shelf the rest of the matches are on.
// The weights are learned from requests skill authors wrote (scripts/train-rank.mjs), a plain linear
// model: nine numbers, no dependency, nothing to download.
export const FEATURES = ['bm', 'cov', 'name', 'desc', 'pair', 'shelf', 'hub', 'rare', 'merged'];
export const WEIGHTS = [3.89, 0.78, 0.61, -0.27, 1.15, 0.68, -0.22, 0.38, 0.24];

// the best three scores of a group count 1, 1/2 and 1/4, so one stray match can't carry a shelf
function groupScore(pool, key) {
  const best = new Map();
  for (const h of pool) { const k = key(h), l = best.get(k) || []; if (l.length < 3) l.push(h.score); best.set(k, l); }
  return (h) => { const l = best.get(key(h)); return (l[0] + (l[1] || 0) / 2 + (l[2] || 0) / 4) / 1.75; };
}

// pool: skills sorted by score, each with f = {cov, name, desc, pair} as shares of the prompt's total
// word weight and f.rare, the weight of the rarest word it matched
export function featuresOf(pool) {
  const max = pool[0]?.score || 1;
  const shelf = groupScore(pool, (h) => h.s + '/' + h.u), hub = groupScore(pool, (h) => h.h);
  return pool.map((h) => [2 * h.score / max, h.f.cov, h.f.name, h.f.desc, h.f.pair, 2 * shelf(h) / max, 2 * hub(h) / max, h.f.rare / 8, Math.min(h.m || 0, 8) / 8]);
}

// r is the log of how likely a skill is against the others: a gap of 2 is about 7 to 1
export function rank(pool, w = WEIGHTS) {
  const x = featuresOf(pool);
  return pool.map((h, i) => ({ ...h, r: +x[i].reduce((s, v, j) => s + v * w[j], 0).toFixed(3) })).sort((a, b) => b.r - a.r);
}
