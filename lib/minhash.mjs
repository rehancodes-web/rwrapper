// MinHash signatures over word 3-shingles + LSH banding, for near-duplicate skills.
function fnv(str, seed) {
  let h = (0x811c9dc5 ^ seed) >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

export function signature(toks, k = 64) {
  const sh = new Set();
  for (let i = 0; i + 2 < toks.length; i++) sh.add(toks[i] + ' ' + toks[i + 1] + ' ' + toks[i + 2]);
  if (!sh.size) for (const t of toks) sh.add(t);
  const sig = new Array(k).fill(0xffffffff);
  for (const s of sh) {
    const h1 = fnv(s, 0), h2 = fnv(s, 0x9e3779b9) | 1;
    for (let j = 0; j < k; j++) {
      const v = (h1 + Math.imul(j, h2)) >>> 0;
      if (v < sig[j]) sig[j] = v;
    }
  }
  return sig;
}

export function similarity(a, b) {
  let m = 0;
  for (let i = 0; i < a.length; i++) if (a[i] === b[i]) m++;
  return m / a.length;
}

// Candidate pairs whose signatures collide in at least one band.
export function candidatePairs(sigs, bands = 16) {
  if (!sigs.length) return [];
  const rows = sigs[0].length / bands;
  const buckets = new Map();
  const seen = new Set();
  const pairs = [];
  sigs.forEach((sig, i) => {
    for (let b = 0; b < bands; b++) {
      let key = b + ':';
      for (let r = 0; r < rows; r++) key += sig[b * rows + r].toString(36) + ',';
      let arr = buckets.get(key);
      if (!arr) buckets.set(key, (arr = []));
      for (const j of arr) {
        const id = j + ':' + i;
        if (!seen.has(id)) { seen.add(id); pairs.push([j, i]); }
      }
      arr.push(i);
    }
  });
  return pairs;
}
