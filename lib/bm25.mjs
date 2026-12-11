// BM25F-style index: each field's terms count with a weight, then plain BM25 over the weighted bag.
export const FIELD_WEIGHTS = { name: 4, alias: 1.5, desc: 2, body: 0.35, tax: 1.5 };

export function prefixLengths(terms) {
  const lengths = new Set();
  for (const term of terms) if (term.length >= 5) lengths.add(term.length);
  return [...lengths].sort((a, b) => b - a);
}

export function buildIndex(docs, k1 = 1.2, b = 0.75) {
  // docs: [{ fields: { name: [stems], desc: [stems], body: [stems] } }]
  const post = Object.create(null);
  const dl = [];
  docs.forEach((d, i) => {
    const tf = new Map();
    let len = 0;
    for (const [f, w] of Object.entries(FIELD_WEIGHTS)) {
      if (!w) continue;
      for (const t of d.fields[f] || []) { tf.set(t, (tf.get(t) || 0) + w); len += w; }
    }
    dl.push(+len.toFixed(2));
    for (const [t, v] of tf) (post[t] ||= []).push([i, +v.toFixed(2)]);
  });
  const avgdl = dl.reduce((a, x) => a + x, 0) / Math.max(1, dl.length);
  return { N: docs.length, avgdl: +avgdl.toFixed(2), dl, k1, b, post, prefixLengths: prefixLengths(Object.keys(post)) };
}

export function search(ix, qStems, topK = 5) {
  const scores = new Map(), matched = new Map();
  for (const t of new Set(qStems)) {
    const p = ix.post[t];
    if (!Array.isArray(p)) continue;
    const idf = Math.log(1 + (ix.N - p.length + 0.5) / (p.length + 0.5));
    for (const [i, tf] of p) {
      const s = idf * (tf * (ix.k1 + 1)) / (tf + ix.k1 * (1 - ix.b + ix.b * ix.dl[i] / ix.avgdl));
      scores.set(i, (scores.get(i) || 0) + s);
      matched.set(i, (matched.get(i) || 0) + 1);
    }
  }
  return [...scores].sort((a, b) => b[1] - a[1]).slice(0, topK).map(([i, s]) => ({ i, s: +s.toFixed(3), m: matched.get(i) }));
}
