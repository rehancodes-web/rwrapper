// Routing eval on requests other people wrote. Skill authors quote example requests in their
// description ("use when the user says 'why did this flop'") and list jobs under "When to use". This
// takes every quote and up to two of those jobs per skill out of the text, rebuilds the index without
// them, then routes each one and checks whether the skill it came from comes back. Nothing is written
// and nothing leaves the machine.
//
//   node scripts/trigger-eval.mjs [--home <dir>] [--out <rwrapper dir>] [--half dev|test] [--misses]
//
// skills are split in two by a hash of their name. tune on --half dev, report --half test.
import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { parseFrontmatter } = await import('../lib/frontmatter.mjs');
const { tokenize, countWords } = await import('../lib/text.mjs');
const { analyze } = await import('../lib/analyze.mjs');
const { routeIndex } = await import('../lib/compile.mjs');
const { route, candidates, SHOW } = await import('../lib/route.mjs');

const QUOTE = /["“]([^"“”\n]{10,140})["”]/g;
export const halfOf = (name) => (createHash('sha1').update(name).digest()[0] % 2 ? 'test' : 'dev');
const quotesIn = (desc) => [...desc.matchAll(QUOTE)].map((m) => m[1].trim())
  .filter((q) => q.split(/\s+/).length >= 3 && new Set(tokenize(q)).size >= 2 && !/[{}<>=]|https?:/.test(q));

export function triggerSet(recs) {
  const leaves = analyze(recs.map((r) => ({ ...r }))).leaves.filter((r) => r.latin);
  const cases = [];
  const owners = new Map();
  for (const r of leaves) for (const q of new Set(quotesIn(r.desc))) {
    const k = q.toLowerCase();
    if (!owners.has(k)) { owners.set(k, new Set()); cases.push({ q, want: owners.get(k) }); }
    owners.get(k).add(r.name);
  }
  return cases;
}

// the jobs an author lists under "When to use", up to two per skill and never more than half of them
const WHEN = /^#{1,4}[ \t]*(?:when to (?:use|apply|activate|invoke)|use (?:this )?(?:skill )?when|triggers?\b|when (?:this|the) skill)[^\n]*\n([\s\S]*?)(?=^#{1,4}[ \t]|(?![\s\S]))/im;
const rank = (s) => createHash('sha1').update(s).digest('hex');
const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export function jobSet(recs) {
  const cases = [], leaves = analyze(recs.map((x) => ({ ...x }))).leaves.filter((x) => x.latin);
  // some packs paste the same line into dozens of skills ("when conducting security assessments that
  // require this implementation"). nobody could say which skill that means, so shared lines are left out
  const text = new Map(), holders = new Map();
  for (const r of leaves) {
    try { text.set(r, parseFrontmatter(readFileSync(r.file, 'utf8').replace(/\r/g, '')).body); } catch { continue; }
    for (const l of new Set(text.get(r).split('\n').map(plain))) if (l) holders.set(l, (holders.get(l) || 0) + 1);
  }
  for (const r of leaves) {
    const sec = text.get(r)?.match(WHEN)?.[1];
    if (!sec) continue;
    const jobs = [...sec.matchAll(/^\s*[-*]\s+(.{12,160})$/gm)].map((m) => m[1])
      .filter((b) => !/not |don't|instead|https?:|^\W*(no|avoid)/i.test(b) && new Set(tokenize(b)).size >= 3 && holders.get(plain(b)) === 1)
      .sort((x, y) => (rank(x) < rank(y) ? -1 : 1));
    for (const hide of jobs.slice(0, Math.min(2, Math.floor(jobs.length / 2) || 1)))
      cases.push({ hide, q: hide.replace(/[*`_]/g, '').replace(/^(the )?(user|you)\s+(asks?|wants?|needs?|says?)( to| for)?\s*/i, ''), want: new Set([r.name]) });
  }
  return cases;
}

// a skill that was merged into a combined one is still the right answer, under its new name
export function creditMerged(cases, recs) {
  const into = new Map(recs.filter((r) => r.mergedInto).map((r) => [r.name, r.mergedInto]));
  for (const c of cases) for (const n of [...c.want]) if (into.has(n)) c.want.add(into.get(n));
  return cases;
}

// every skill's text without any of the quotes, so the router can't match a request to itself
export function withoutQuotes(recs, cases) {
  const quotes = cases.filter((c) => !c.hide).map((c) => c.q.toLowerCase());
  const jobs = new Map();
  for (const c of cases) if (c.hide) for (const n of c.want) (jobs.get(n) || jobs.set(n, []).get(n)).push(c.hide.toLowerCase());
  return recs.map((r) => {
    let src;
    try { src = readFileSync(r.file, 'utf8').replace(/\r/g, ''); } catch { return { ...r }; }
    const low = src.toLowerCase();
    const hit = [...(jobs.get(r.name) || []), ...quotes.filter((q) => low.includes(q))];
    if (!hit.length) return { ...r };
    const strip = (s) => { for (const q of hit) { let i; while ((i = s.toLowerCase().indexOf(q)) >= 0) s = s.slice(0, i) + ' ' + s.slice(i + q.length); } return s; };
    const { body } = parseFrontmatter(src);
    const desc = strip(r.desc);
    const text = strip(body);
    return { ...r, desc, deep: countWords(text), toks: { ...r.toks, desc: tokenize(desc), body: tokenize(text).slice(0, 220) } };
  });
}

export function score(cases, rt, opts) {
  const t = { n: 0, top1: 0, top3: 0, top5: 0, hub: 0, shelf: 0, spoke: 0, spokeFirst: 0, spokeList: 0, misses: [] };
  const where = new Map(rt.docs.map((d) => [d.n, d]));
  for (const c of cases) {
    const want = [...c.want].map((n) => where.get(n)).filter(Boolean);
    if (!want.length) continue;
    t.n++;
    const r = route(c.q, rt, { k: SHOW, ...opts });
    const hits = r?.hits || [];
    const right = (h) => h && c.want.has(h.n), hub = (h) => h && want.some((w) => w.h === h.h);
    if (right(hits[0])) t.top1++;
    if (hits.slice(0, 3).some(right)) t.top3++;
    if (hits.some(right)) t.top5++; else t.misses.push([c.q, [...c.want][0], hits[0]?.n]);
    if (hub(hits[0])) t.hub++;
    if (hits[0] && want.some((w) => w.s === hits[0].s && w.u === hits[0].u)) t.shelf++;
    if (r?.confident) { t.spoke++; if (right(hits[0])) t.spokeFirst++; if (candidates(hits).some(right)) t.spokeList++; }
  }
  return t;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
  const out = opt('out', join(opt('home', homedir()), '.claude', 'rwrapper'));
  const f = join(out, 'cache.json');
  if (!existsSync(f)) { console.error(`no ${f}: run rwrapper build first`); process.exit(1); }
  const recs = Object.values(JSON.parse(readFileSync(f, 'utf8'))).map((x) => x?.rec).filter(Boolean);
  const merged = JSON.parse(readFileSync(join(ROOT, 'branches', 'website', 'merged.json'), 'utf8'));
  const half = opt('half', 'test');
  const quotes = triggerSet(recs), jobs = jobSet(recs);
  creditMerged([...quotes, ...jobs], analyze(recs.map((r) => ({ ...r })), { merged }).recs);
  const rt = routeIndex(analyze(withoutQuotes(recs, [...quotes, ...jobs]), { merged }));
  const pc = (x, n) => (100 * x / Math.max(1, n)).toFixed(0) + '%';
  console.log(`${half} half, ${rt.docs.length} skills to choose from`);
  for (const [label, set] of [['requests quoted by skill authors', quotes], ['jobs listed under "when to use"', jobs]]) {
    const t = score(set.filter((c) => halfOf([...c.want][0]) === half), rt);
    console.log(`\n${t.n} ${label}`);
    console.log(`  exact skill first ${pc(t.top1, t.n)} · in the top 3 ${pc(t.top3, t.n)} · in the top 5 ${pc(t.top5, t.n)} · right hub ${pc(t.hub, t.n)}`);
    console.log(`  hook spoke on ${pc(t.spoke, t.n)}, and when it did the right skill was first ${pc(t.spokeFirst, t.spoke)} of the time and one it named ${pc(t.spokeList, t.spoke)}`);
    if (process.argv.includes('--misses')) for (const [q, w, g] of t.misses.slice(0, 40)) console.log(`  ✗ ${q.slice(0, 70).padEnd(70)} want ${w} got ${g}`);
  }
}
