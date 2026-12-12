// Offline routing eval. Compares the rwrapper router against a names-only baseline: what Claude
// is left with when the listing budget drops descriptions and only skill names remain.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tokenize } from './text.mjs';
import { buildIndex, search } from './bm25.mjs';
import { route, loadRoute } from './route.mjs';

export async function evaluate({ root, out, file = join(root, 'test', 'prompts.json'), quiet = false }) {
  const prompts = JSON.parse(readFileSync(file, 'utf8'));
  const rt = loadRoute(out);
  const g = JSON.parse(readFileSync(join(out, 'graph.json'), 'utf8'));
  const canon = new Map();
  const up = new Map();
  for (const l of g.links) if (['duplicate_of', 'near_duplicate_of', 'merged_into'].includes(l.relation)) up.set(l.source, l.target);
  const resolve = (n) => { let x = n, i = 0; while (up.has(x) && i++ < 5) x = up.get(x); return x; };
  const section = new Map(g.nodes.filter((n) => n.file_type === 'skill').map((n) => [n.id, n.community_name]));
  const skills = g.nodes.filter((n) => n.file_type === 'skill').map((n) => n.id);
  for (const s of skills) canon.set(s, resolve(s));
  const namesIx = buildIndex(skills.map((s) => ({ fields: { name: tokenize(s.replace(/[-_:]/g, ' ')) } })));

  // a pack that ships a skill under a name already taken installs it with its pack id in front and
  // maybe a -2 after (ecc-django-tdd-2 for django-tdd), so that copy counts as the same answer
  const copyOf = (n, w) => { const k = w.replace(/[^a-z0-9-]/g, ''); return new RegExp('^([a-z0-9]+-)?' + k + '(-\\d+)?$').test(n); };
  const same = (n, w) => n === w || canon.get(n) === canon.get(w) || canon.get(n) === w || copyOf(n, w);
  // sub:<section>/<topic> is right when the hit sits on that shelf, for test sets that label the job, not a skill
  const ok = (want, names, topSection, hits = []) => want.some((w) => w.startsWith('section:')
    ? topSection === w.slice(8)
    : w.startsWith('sub:') ? hits.some((h) => h.s + '/' + h.u === w.slice(4))
    : names.some((n) => same(n, w)));

  // the test set names skills from the author's library. a want that isn't installed here can't be
  // hit, so it's dropped, and a prompt left with nothing to check is skipped instead of counted wrong
  const have = new Set([...skills, ...canon.values()]);
  const shelfOf = new Map(rt.docs.map((d) => [d.n, d]));
  const res = { n: 0, skipped: [], router: { top1: 0, top3: 0, hub: 0, silent: 0 }, namesOnly: { top1: 0, top3: 0 }, rows: [] };
  for (const [p, all] of prompts) {
    const want = all.filter((w) => w.startsWith('section:') || w.startsWith('sub:') || have.has(w));
    if (!want.length) { res.skipped.push(p); continue; }
    res.n++;
    const r = route(p, rt);
    const names = (r?.hits || []).map((h) => h.n);
    const top = r?.hits?.[0];
    const conf = r?.confident;
    const wantSections = new Set(want.map((w) => (w.startsWith('section:') ? w.slice(8) : w.startsWith('sub:') ? w.slice(4).split('/')[0] : section.get(canon.get(w) || w))).filter(Boolean));
    const hits = r?.hits || [];
    const r1 = ok(want, names.slice(0, 1), top?.s, hits.slice(0, 1)), r3 = ok(want, names, top?.s, hits);
    const hub = top && wantSections.has(top.s);
    const b = search(namesIx, tokenize(p), 3).map((h) => skills[h.i]);
    const bh = b.map((n) => shelfOf.get(n) || {});
    const b1 = ok(want, b.slice(0, 1), section.get(b[0]), bh.slice(0, 1)), b3 = ok(want, b, section.get(b[0]), bh);
    res.router.top1 += r1; res.router.top3 += r3; res.router.hub += !!hub; res.router.silent += !conf;
    res.namesOnly.top1 += b1; res.namesOnly.top3 += b3;
    res.rows.push({ p, want, router: names, conf: !!conf, hub: top?.h, namesOnly: b, r3, b3 });
  }
  const negFile = join(root, 'test', 'negatives.json');
  const negs = existsSync(negFile) ? JSON.parse(readFileSync(negFile, 'utf8')) : [];
  res.falseFires = negs.filter((p) => route(p, rt)?.confident);
  if (!quiet) {
    const pct = (x) => `${Math.round((100 * x) / res.n)}%`;
    for (const r of res.rows) console.log(`${r.r3 ? '✓' : '✗'} ${r.b3 ? '✓' : '✗'}  ${r.p.slice(0, 58).padEnd(58)} → ${r.router[0] || '-'} [${r.hub || ''}]${r.conf ? '' : ' (silent)'}`);
    console.log(`\nrouter      top-1 ${pct(res.router.top1)}  top-3 ${pct(res.router.top3)}  right hub ${pct(res.router.hub)}  hook silent on ${res.router.silent}/${res.n}`);
    console.log(`hook fires on ${res.falseFires.length}/${negs.length} chatty or meta prompts${res.falseFires.length ? ': ' + res.falseFires.join(' | ') : ''}`);
    if (res.skipped.length) console.log(`skipped ${res.skipped.length} prompt(s) whose expected skills aren't installed here`);
    console.log(`names-only  top-1 ${pct(res.namesOnly.top1)}  top-3 ${pct(res.namesOnly.top3)}   (baseline: listing with descriptions dropped)`);
  }
  return res;
}
