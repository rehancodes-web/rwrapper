// Writes the tree: hub skills (one listed skill per section), subsection files, the router
// index, a graphify-compatible graph and the proposed listing settings.
import { mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SECTIONS, SUB_LABELS } from './taxonomy.mjs';
const TAX = new Map();
export const taxWords = (secObj, sub) => {
  const k = (secObj?.id || '') + '/' + sub;
  if (!TAX.has(k)) TAX.set(k, [...new Set(tokenize((secObj?.subs?.[sub] || []).join(' ')))]);
  return TAX.get(k);
};
import { tokenize, readCounts, firstSentence, safeName, safePath } from './text.mjs';
import { buildIndex } from './bm25.mjs';
import { writeIndex } from './fastindex.mjs';
import { writeAtomic } from './fsx.mjs';
import { webGuide } from './webdev.mjs';
import { stageGuide } from './jobs.mjs';

const fwd = (p) => p.replace(/\\/g, '/');
const BASE_SEC = Object.fromEntries(SECTIONS.map((s) => [s.id, s]));
BASE_SEC.misc = { id: 'misc', hub: 'rmisc', label: 'everything else', verb: 'any task no other r-hub covers' };
const subLabel = (sub) => SUB_LABELS[sub] || sub.replace(/-/g, ' ');

// Greedy max-coverage keyword selection (submodular): each pick maximises newly-covered leaves,
// weighted by distinctiveness, until the character budget is spent.
export function compileDescription(sec, subs, globalDf, totalLeaves, budget = 1000) {
  const head = `Hub for ${sec.label}: load before ${sec.verb}. Routes to `;
  const leaves = [], subOf = [];
  for (const [sub, list] of subs) for (const r of list) { leaves.push(r); subOf.push(sub); }
  const surface = new Map();
  const cover = new Map();
  // Candidates: the section's taxonomy keywords plus words shared by 2+ skill names. Rare words
  // from a single description steer nothing, so they never enter the hub description.
  const nameDf = new Map();
  leaves.forEach((r) => { for (const t of new Set(tokenize(r.folder.replace(/[-_]/g, ' '), surface))) nameDf.set(t, (nameDf.get(t) || 0) + 1); });
  const prior = new Set(Object.values(sec.subs || {}).flat().flatMap((k) => tokenize(k, surface)));
  const NOISE = /^(ecc|openmontage|hyperframes|gsd|core|bmad|claude|combined|merges|pattern|skill|tool|guide|best|practice|has|asks)$/;
  const candidate = (t) => !NOISE.test(t) && (prior.has(t) || (nameDf.get(t) || 0) >= 2);
  leaves.forEach((r, i) => {
    const toks = tokenize(r.folder.replace(/[-_]/g, ' ') + ' ' + (r.latin ? r.desc : ''), surface);
    for (const t of new Set(toks)) if (candidate(t)) (cover.get(t) || cover.set(t, []).get(t)).push(i);
  });
  const word = (t) => [...(surface.get(t) || new Map([[t, 1]]))].sort((a, b) => b[1] - a[1])[0][0];
  const hits = new Uint16Array(leaves.length);
  const chosen = new Map(subs.map(([s]) => [s, []]));
  const used = new Set(subs.flatMap(([s]) => tokenize(subLabel(s))));
  // name the biggest subsections that fit the budget; the rest are still in the hub body
  let shown = subs.length;
  const tail = () => (shown < subs.length ? `; and ${subs.length - shown} more` : '');
  const render = () => head + subs.slice(0, shown).map(([s]) => {
    const k = chosen.get(s);
    return subLabel(s) + (k.length ? ` (${k.join(', ')})` : '');
  }).join('; ') + tail() + '.';
  while (shown > 3 && render().length > budget * 0.92) shown--;
  const shownSubs = new Set(subs.slice(0, shown).map(([s]) => s));
  for (;;) {
    let best = null, bestGain = 0;
    for (const [t, idx] of cover) {
      if (used.has(t) || t.length < 2 || idx.length < 2) continue;
      const g = (globalDf.get(t) || 1) / totalLeaves;
      if (g > 0.08 && !prior.has(t)) continue; // too generic to steer routing
      let gain = 0;
      for (const i of idx) gain += hits[i] === 0 ? 1 : hits[i] === 1 ? 0.35 : 0.05;
      gain *= Math.log(1 + 1 / g);
      if (gain > bestGain) { bestGain = gain; best = t; }
    }
    if (!best) break;
    used.add(best);
    const idx = cover.get(best);
    const tally = new Map();
    for (const i of idx) { hits[i]++; tally.set(subOf[i], (tally.get(subOf[i]) || 0) + 1); }
    const top = [...tally].filter(([s]) => shownSubs.has(s)).sort((a, b) => b[1] - a[1])[0];
    if (!top) continue;
    chosen.get(top[0]).push(word(best));
    if (render().length > budget) { chosen.get(top[0]).pop(); break; }
  }
  return render();
}

function row(r, more = '') {
  const gist = r.latin ? firstSentence(r.desc, 100) : '(non-English description)';
  const extra = [r.alts?.length ? `also: ${r.alts.slice(0, 4).map(safeName).join(', ')}` : '', more].filter(Boolean).join('; ');
  const slash = r.slashOnly ? ` (needs its own frontmatter: ask the user to run /${safeName(r.name)} instead of reading it)` : '';
  return `- **${safeName(r.name)}**: ${gist.replace(/[`*]/g, '')}${extra ? ` (${extra})` : ''}${slash} → \`${safePath(fwd(r.file))}\``;
}

// Hubs give Claude a command to run (flow start, ...). The copy that builds them may be npx's cache,
// which npm clears, and plugin copies live in a folder named after their version, so either path goes
// stale. rw.mjs in the output folder never moves: it runs the newest installed plugin copy, or the
// copy that wrote it when there is no plugin.
export function writeLauncher(out, home, root) {
  const file = join(out, 'rw.mjs');
  const plugins = fwd(join(home, '.claude', 'plugins', 'cache', 'rwrapper', 'rwrapper'));
  const fallback = fwd(join(root, 'bin', 'rw.mjs'));
  mkdirSync(out, { recursive: true });
  writeFileSync(file, `// written by rwrapper build. runs the newest installed rwrapper so commands in the hubs survive updates
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const plugins = ${JSON.stringify(plugins)};
const num = (v) => v.split(/[.-]/).map((x) => parseInt(x, 10) || 0);
const newer = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
let target = ${JSON.stringify(fallback)};
try {
  const v = readdirSync(plugins).filter((d) => existsSync(join(plugins, d, 'bin', 'rw.mjs'))).sort(newer).pop();
  if (v) target = join(plugins, v, 'bin', 'rw.mjs');
} catch {}
if (!existsSync(target)) { console.error('rwrapper: no installed copy found. reinstall with: npx @rehancodes-web/rwrapper install'); process.exit(1); }
await import(pathToFileURL(target).href);
`);
  return file;
}

// about 4,000 tokens, read once when the hub is opened
const INLINE_CHARS = 16000;

export function compile(a, { out, home, root, mergedCounts = {}, inlineMax = 8, learned = {}, hubDescChars = 1000 }) {
  // built-in sections plus the hubs this library grew (see analyze step 5)
  const SEC = { ...BASE_SEC, ...Object.fromEntries((a.autoSections || []).map((s) => [s.id, s])) };
  TAX.clear();
  const treeDir = join(out, 'tree'), hubDir = join(out, 'hubs');
  const launcher = root ? writeLauncher(out, home, root) : join(out, 'rw.mjs');
  rmSync(treeDir, { recursive: true, force: true });
  rmSync(hubDir, { recursive: true, force: true });
  mkdirSync(treeDir, { recursive: true });

  const globalDf = new Map();
  for (const r of a.leaves) for (const t of new Set([...r.toks.name, ...r.toks.desc])) globalDf.set(t, (globalDf.get(t) || 0) + 1);

  const bySec = new Map();
  for (const r of a.leaves) {
    const s = bySec.get(r.section) || bySec.set(r.section, new Map()).get(r.section);
    (s.get(r.sub) || s.set(r.sub, []).get(r.sub)).push(r);
  }
  const hubs = [];
  const indexLines = ['# rwrapper skill tree', '', `Built ${new Date().toISOString().slice(0, 10)}. Each section is one listed hub skill. Read a row's path and follow that SKILL.md.`, ''];
  // one shared budget for all hub descriptions, split by how many subsections each hub has to name
  const weight = (subMap) => 1 + Math.sqrt(subMap.size);
  const totalW = [...bySec.values()].reduce((s, m) => s + weight(m), 0) || 1;
  const pool = hubDescChars * bySec.size;
  for (const [secId, subMap] of [...bySec].sort((x, y) => (x[0] === 'misc') - (y[0] === 'misc'))) {
    const sec = SEC[secId];
    const subs = [...subMap].sort((x, y) => y[1].length - x[1].length);
    const packed = (r) => (/^(ecc|openmontage|hyperframes|gsd-core|ui-ux-pro-max-skill)-|-\d+$/.test(r.folder) ? 1 : 0);
    for (const [, list] of subs) list.sort((x, y) => (y.usage || 0) - (x.usage || 0) || packed(x) - packed(y) || x.name.localeCompare(y.name));
    const share = Math.max(160, Math.min(1000, Math.floor((pool * weight(subMap)) / totalW)));
    const desc = compileDescription(sec, subs, globalDf, a.leaves.length, share);
    // every extra file is a step Claude can skip, so subsections go inline smallest first for as long as
    // the hub stays readable. a small hub ends up listing every one of its skills
    const rowsOf = new Map(subs.map(([sub, list]) => [sub, list.map((r) => row(r, mergedCounts[r.name] ? `merges ${mergedCounts[r.name]}` : ''))]));
    const inline = new Set();
    let room = INLINE_CHARS;
    for (const [sub, list] of [...subs].sort((x, y) => x[1].length - y[1].length)) {
      const size = rowsOf.get(sub).join('\n').length;
      if (list.length > inlineMax && size > room) break;
      inline.add(sub); room -= size;
    }
    const body = [`# ${sec.hub}`, '', `rwrapper hub for ${sec.label}. Pick the line that fits the task, Read the SKILL.md at its path, and follow it as if that skill had been invoked (resolve its relative links against its own folder). Combine lines when the task spans them. If nothing fits, search every skill in your own words with \`node "${fwd(launcher)}" find "<wording>" "<another wording>"\`, or Read \`${fwd(join(treeDir, 'index.md'))}\`.`, ''];
    indexLines.push(`## ${sec.hub}: ${sec.label}`);
    body.push(...stageGuide(a.leaves, secId));
    for (const [sub, list] of subs) {
      const rows = rowsOf.get(sub);
      if (inline.has(sub)) {
        body.push(`## ${subLabel(sub)}`, ...rows, '');
      } else {
        const f = join(treeDir, secId, `${sub}.md`);
        mkdirSync(join(treeDir, secId), { recursive: true });
        writeFileSync(f, [`# ${sec.hub} › ${subLabel(sub)}`, '', 'Read the SKILL.md at the path of the best line and follow it.', '', ...rows, ''].join('\n'));
        const top = list.slice(0, 6).map((r) => r.name).join(', ');
        body.push(`## ${subLabel(sub)}`, `${list.length} skills (${top}, ...): Read \`${fwd(f)}\``, '');
      }
      indexLines.push(`- ${subLabel(sub)}: ${list.length}`);
    }
    // skills filed under another hub that fit this one nearly as well, so they are here too
    const also = a.leaves.filter((r) => r.also?.section === secId && r.section !== secId && SEC[r.section]);
    if (also.length) {
      const rows = also.map((r) => row(r, `filed under ${SEC[r.section].hub}`));
      if (also.length <= inlineMax * 2) body.push('## also relevant here', ...rows, '');
      else {
        const f = join(treeDir, secId, 'also.md');
        mkdirSync(join(treeDir, secId), { recursive: true });
        writeFileSync(f, [`# ${sec.hub} › also relevant`, '', 'Skills filed under another hub that fit this one too. Read the SKILL.md at the path of the best line and follow it.', '', ...rows, ''].join('\n'));
        body.push('## also relevant here', `${also.length} skills filed under other hubs (${also.slice(0, 6).map((r) => r.name).join(', ')}, ...): Read \`${fwd(f)}\``, '');
      }
      indexLines.push(`- also relevant: ${also.length}`);
    }
    indexLines.push('');
    const pb = root && join(root, 'playbooks', secId + '.md');
    if (pb && existsSync(pb)) body.push(readFileSync(pb, 'utf8').replaceAll('{{rw}}', `node "${fwd(launcher)}"`));
    const md = `---\nname: ${sec.hub}\ndescription: ${JSON.stringify(desc)}\n---\n\n${body.join('\n')}`;
    mkdirSync(join(hubDir, sec.hub), { recursive: true });
    writeFileSync(join(hubDir, sec.hub, 'SKILL.md'), md);
    hubs.push({ name: sec.hub, section: secId, descChars: desc.length, bodyChars: body.join('\n').length, leaves: subs.reduce((n, [, l]) => n + l.length, 0) });
  }

  const { docs, ix } = routeIndex(a, { SEC, learned });
  const routeJSON = JSON.stringify({ docs, ix });
  writeAtomic(join(out, 'route.json'), routeJSON);
  writeIndex(out, { docs, ix }, Buffer.byteLength(routeJSON)); // what the prompt hook reads
  const guide = webGuide(docs);
  if (guide) {
    writeAtomic(join(treeDir, 'webdev.md'), guide);
    indexLines.splice(4, 0, '[Web development workflow](webdev.md)', '');
  }
  writeAtomic(join(treeDir, 'index.md'), indexLines.join('\n'));

  writeFileSync(join(out, 'graph.json'), JSON.stringify(toGraph(a, SEC)));
  return { hubs };
}

// router index (BM25F over canonical leaves; alt names fold into the name field)
export function routeIndex(a, { SEC = { ...BASE_SEC, ...Object.fromEntries((a.autoSections || []).map((s) => [s.id, s])) }, learned = {} } = {}) {
  const absorbed = new Map();
  for (const r of a.recs) if (r.mergedInto) (absorbed.get(r.mergedInto) || absorbed.set(r.mergedInto, []).get(r.mergedInto)).push(r.folder);
  const docs = a.leaves.map((r) => ({ n: r.name, p: fwd(r.file), s: r.section, u: r.sub, h: SEC[r.section].hub, ...(r.also && SEC[r.also.section] && r.also.section !== r.section ? { a: SEC[r.also.section].hub } : {}), l: r.latin ? 1 : 0, m: new Set(absorbed.get(r.name) || []).size }));
  const ix = buildIndex(a.leaves.map((r) => ({ fields: {
    name: r.toks.name,
    alias: [...(r.alts || []), ...new Set(absorbed.get(r.name) || [])].flatMap((x) => tokenize(x.replace(/[-_:]/g, ' ')))
      .concat(learned[r.name] || []),
    desc: r.latin ? r.toks.desc : [], body: r.latin ? (r.deep === undefined ? r.toks.body : readCounts(r.deep)) : [],
    // the subsection's taxonomy words, so a skill with a one-line description still matches the
    // words people use for its job ("milestone" for sprint-planning). low weight, it only breaks ties
    tax: taxWords(SEC[r.section], r.sub) } })));
  return { docs, ix };
}

// networkx node-link JSON, the format graphify reads (graphify query ... --graph <file>).
export function toGraph(a, SEC) {
  const nodes = [{ id: 'rwrapper', label: 'rwrapper', file_type: 'root', community: 0, community_name: 'root', source_file: '', source_location: '' }];
  const links = [];
  const secIds = [...new Set(a.recs.map((r) => r.section).filter(Boolean))];
  const comm = Object.fromEntries(secIds.map((s, i) => [s, i + 1]));
  const L = (source, target, relation, w = 1) => links.push({ source, target, relation, confidence: 'EXTRACTED', confidence_score: 1, weight: w });
  const subSeen = new Set();
  for (const s of secIds) {
    nodes.push({ id: `section:${s}`, label: `${SEC[s].hub} (${SEC[s].label})`, file_type: 'section', community: comm[s], community_name: s, source_file: '', source_location: '' });
    L('rwrapper', `section:${s}`, 'contains');
  }
  for (const r of a.recs) {
    if (!r.section) continue;
    const subId = `sub:${r.section}/${r.sub}`;
    if (!subSeen.has(subId)) {
      subSeen.add(subId);
      nodes.push({ id: subId, label: `${r.section} › ${subLabel(r.sub)}`, file_type: 'subsection', community: comm[r.section], community_name: r.section, source_file: '', source_location: '' });
      L(`section:${r.section}`, subId, 'contains');
    }
    nodes.push({ id: r.name, label: r.name, file_type: 'skill', community: comm[r.section], community_name: r.section,
      source_file: fwd(r.file), source_location: 'L1', description: r.latin ? firstSentence(r.desc, 160) : '', pinned: !!r.pinned });
    if (r.dupOf) L(r.name, r.dupOf, 'duplicate_of');
    else if (r.altOf) L(r.name, r.altOf, 'near_duplicate_of', 0.8);
    else if (r.mergedInto) L(r.name, r.mergedInto, 'merged_into');
    else L(subId, r.name, 'contains');
  }
  for (const [x, y, s] of a.simEdges) L(x, y, 'similar_to', s);
  return { directed: true, multigraph: false, graph: { name: 'rwrapper skill tree' }, nodes, links, hyperedges: [] };
}
