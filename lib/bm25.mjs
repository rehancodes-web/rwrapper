// BM25F-style index: each field's terms count with a weight, then plain BM25 over the weighted bag.
export const FIELD_WEIGHTS = { name: 4, alias: 1.5, desc: 2, body: 0.35, tax: 1.5 };

const IN = { name: 1, alias: 1, desc: 2 };

export function prefixLengths(terms) {
  const lengths = new Set();
  for (const term of terms) if (term.length >= 5) lengths.add(term.length);
  return [...lengths].sort((a, b) => b - a);
}

export function buildIndex(docs, k1 = 2, b = 0.75) {
  // docs: [{ fields: { name: [stems], desc: [stems], body: [stems or [stem, count]] } }]
  // a posting is [doc, weighted count, where]: 1 the name or an alias has the word, 2 the description
  const post = Object.create(null), pairs = Object.create(null);
  const dl = [];
  docs.forEach((d, i) => {
    const tf = new Map(), where = new Map();
    let len = 0;
    for (const [f, w] of Object.entries(FIELD_WEIGHTS)) {
      if (!w) continue;
      for (const x of d.fields[f] || []) { const [t, n] = typeof x === 'string' ? [x, 1] : x; tf.set(t, (tf.get(t) || 0) + w * n); len += w * n; if (IN[f]) where.set(t, where.get(t) | IN[f]); }
    }
    dl.push(+len.toFixed(2));
    for (const [t, v] of tf) (post[t] ||= []).push(where.has(t) ? [i, +v.toFixed(2), where.get(t)] : [i, +v.toFixed(2)]);
    const seen = new Set();
    for (const f of ['name', 'desc']) {
      const l = d.fields[f] || [];
      for (let j = 1; j < l.length; j++) seen.add(l[j - 1] + ' ' + l[j]);
    }
    for (const p of seen) (pairs[p] ||= []).push(i);
  });
  const avgdl = dl.reduce((a, x) => a + x, 0) / Math.max(1, dl.length);
  return { N: docs.length, avgdl: +avgdl.toFixed(2), dl, k1, b, post, pairs, prefixLengths: prefixLengths(Object.keys(post)) };
}

// the postings for one term: a lookup on the parsed index, or a read from route.idx (lib/fastindex.mjs)
export function postingsOf(ix, t) {
  if (ix.postings) return ix.postings(t);
  return Object.hasOwn(ix.post, t) ? ix.post[t] : undefined;
}

// skills with the two words side by side in their name or description
function pairOf(ix, p) {
  if (ix.postings) return ix.postings(p);
  return ix.pairs && Object.hasOwn(ix.pairs, p) ? ix.pairs[p] : undefined;
}

const idfOf = (ix, n) => Math.log(1 + (ix.N - n + 0.5) / (n + 0.5));

export function search(ix, qStems, topK = 5) {
  const at = new Map(), idf = new Map();
  let total = 0;
  for (const t of new Set(qStems)) {
    const p = postingsOf(ix, t), w = idfOf(ix, Array.isArray(p) ? p.length : 0);
    idf.set(t, w); total += w;
    if (!Array.isArray(p)) continue;
    for (const [i, tf, where = 0] of p) {
      let h = at.get(i);
      if (!h) at.set(i, h = { s: 0, m: 0, cov: 0, name: 0, desc: 0, pair: 0, rare: 0 });
      h.s += w * (tf * (ix.k1 + 1)) / (tf + ix.k1 * (1 - ix.b + ix.b * ix.dl[i] / ix.avgdl));
      h.m++; h.cov += w;
      if (where & 1) h.name += w;
      if (where & 2) h.desc += w;
      if (w > h.rare) h.rare = w;
    }
  }
  for (let j = 1; j < qStems.length; j++) {
    const a = qStems[j - 1], b = qStems[j], p = pairOf(ix, a + ' ' + b);
    if (Array.isArray(p)) for (const i of p) { const h = at.get(i); if (h) h.pair += (idf.get(a) + idf.get(b)) / 2; }
  }
  return [...at].sort((x, y) => y[1].s - x[1].s).slice(0, topK).map(([i, h]) => ({ i, s: +h.s.toFixed(3), m: h.m,
    f: { cov: h.cov / total, name: h.name / total, desc: h.desc / total, pair: h.pair / total, rare: h.rare } }));
}
