// route.idx holds the same index as route.json, laid out so the prompt hook parses only the words in
// the prompt. route.json is one big JSON value: on a 3,700-skill library that is 4.7 MB to parse on
// every prompt, for a lookup that needs a handful of words out of 23,000.
//
// layout, all in one file so a rebuild swaps it in one rename and a reader never sees half of one:
//   line 1   {"v":2,"head":n}                                 bytes of the header after this line
//   header   {meta, src, buckets: [[offset, length], ...], docs: [offset, length]}
//   body     one JSON object per bucket {term: postings}, then the docs array. offsets are from the body
import { openSync, readSync, closeSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { writeAtomic } from './fsx.mjs';

const VERSION = 2, BUCKETS = 256;

export function bucketOf(term) {
  let h = 0;
  for (let i = 0; i < term.length; i++) h = (h * 31 + term.charCodeAt(i)) >>> 0;
  return h % BUCKETS;
}

// src is the byte size of the route.json this was built from: if another version of rwrapper rewrites
// route.json alone, the two stop matching and the hook goes back to route.json
export function packIndex({ docs, ix }, src) {
  const { post, pairs = {}, ...meta } = ix;
  const groups = Array.from({ length: BUCKETS }, () => Object.create(null));
  for (const t of Object.keys(post)) groups[bucketOf(t)][t] = post[t];
  for (const p of Object.keys(pairs)) groups[bucketOf(p)][p] = pairs[p]; // "two words", a space keeps them apart from terms
  const parts = [], buckets = [];
  let at = 0;
  const add = (v) => { const b = Buffer.from(JSON.stringify(v)); parts.push(b); const span = [at, b.length]; at += b.length; return span; };
  for (const g of groups) buckets.push(add(g));
  const head = Buffer.from(JSON.stringify({ meta, src, buckets, docs: add(docs) }));
  return Buffer.concat([Buffer.from(JSON.stringify({ v: VERSION, head: head.length }) + '\n'), head, ...parts]);
}

export function writeIndex(out, route, src) { writeAtomic(join(out, 'route.idx'), packIndex(route, src)); }

// same shape as the parsed route.json for everything route() and the hooks use. read(offset, length)
// gives bytes of the file, so only the header, the docs and the prompt's buckets ever leave the disk
export function openIndex(read) {
  const first = read(0, 64).toString('utf8');
  const nl = first.indexOf('\n');
  const { v, head } = JSON.parse(first.slice(0, nl));
  if (v !== VERSION) throw new Error(`route.idx version ${v}`);
  const body = nl + 1 + head;
  const { meta, src, buckets, docs } = JSON.parse(read(nl + 1, head).toString('utf8'));
  const part = ([off, len]) => JSON.parse(read(body + off, len).toString('utf8'));
  const seen = new Map();
  const postings = (t) => {
    const b = bucketOf(t);
    let g = seen.get(b);
    if (!g) seen.set(b, g = part(buckets[b]));
    return Object.hasOwn(g, t) ? g[t] : undefined;
  };
  let all;
  return { src, ix: { ...meta, postings }, get docs() { return all ||= part(docs); } };
}

// null when there is no usable fast index, the caller then reads route.json. the file stays open until
// the process ends: hooks live for a moment, and an open file keeps its content through a rebuild
export function loadIndex(out) {
  let fd;
  try {
    fd = openSync(join(out, 'route.idx'), 'r');
    const rt = openIndex((at, len) => {
      const b = Buffer.alloc(len);
      let n = 0;
      while (n < len) { const got = readSync(fd, b, n, len - n, at + n); if (!got) break; n += got; }
      return b.subarray(0, n);
    });
    if (rt.src === statSync(join(out, 'route.json')).size) return rt;
  } catch { /* missing, broken or from another version */ }
  if (fd !== undefined) closeSync(fd);
  return null;
}
