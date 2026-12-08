#!/usr/bin/env node
// rwrapper CLI. Everything here runs locally with zero model calls.
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { scanAll, skillRoots } from '../lib/scan.mjs';
import { analyze, loadUsage, pinsFromClaudeMd } from '../lib/analyze.mjs';
import { compile } from '../lib/compile.mjs';
import { propose, apply, undo, listingChars } from '../lib/settings.mjs';
import { runHook, route, loadRoute } from '../lib/route.mjs';
import { evaluate } from '../lib/eval.mjs';
import { loadConfig, configPath, writeDefaultConfig, ignored } from '../lib/config.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
const argv = process.argv.slice(2);
const cmd = argv[0] && !argv[0].startsWith('--') ? argv.shift() : (argv.includes('--version') || argv.includes('-v') ? 'version' : 'help');
const flag = (n) => argv.includes('--' + n);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const VALUED = new Set(['--home', '--out', '--settings']);
const positional = argv.filter((a, i) => !a.startsWith('--') && !VALUED.has(argv[i - 1]));

const HOME = opt('home', process.env.RWRAPPER_USER_HOME || homedir());
const OUT = opt('out', process.env.RWRAPPER_HOME || join(HOME, '.claude', 'rwrapper'));
const SETTINGS = opt('settings', join(HOME, '.claude', 'settings.json'));
const WEB = join(ROOT, 'branches', 'website', 'skills');
const k = (n) => (n / 1000).toFixed(1) + 'k';
const tok = (chars) => Math.round(chars / 4);

function config() {
  try { const c = loadConfig(OUT); for (const w of c.warnings) console.error('rwrapper config: ' + w); return c; }
  catch (e) { console.error('rwrapper: ' + e.message); process.exit(1); }
}

async function build() {
  const t0 = performance.now();
  const cfg = config();
  const extra = flag('with-website') || cfg.website || existsSync(join(OUT, 'with-website')) ? [{ dir: WEB, prefix: '', source: 'rwrapper' }] : [];
  const scanned = await scanAll(HOME, join(OUT, 'cache.json'), extra);
  const { cached, parsed } = scanned;
  const recs = scanned.recs.filter((r) => !ignored(r.name, cfg.ignore));
  const skillsDir = join(HOME, '.claude', 'skills');
  if (!flag('in-place')) for (const r of recs) if (r.source === 'rwrapper') { r.installFrom = dirname(r.file); r.file = join(skillsDir, r.folder, 'SKILL.md'); }
  const usage = loadUsage(HOME);
  for (const r of recs) r.usage = usage[r.name] || 0;
  const merged = JSON.parse(readFileSync(join(ROOT, 'branches', 'website', 'merged.json'), 'utf8'));
  const names = new Set(recs.map((r) => r.name));
  const userPins = existsSync(join(OUT, 'pins.txt')) ? readFileSync(join(OUT, 'pins.txt'), 'utf8').split(/\s+/).filter(Boolean) : [];
  const pins = [...pinsFromClaudeMd(HOME, names), ...userPins, ...cfg.pins.filter((n) => names.has(n))];
  const a = analyze(recs, { usage, merged, pins, nearDup: cfg.nearDuplicate });
  mkdirSync(OUT, { recursive: true });
  const mergedCounts = Object.fromEntries(Object.entries(merged).map(([n, s]) => [n, s.length]));
  const { hubs } = compile(a, { out: OUT, home: HOME, root: ROOT, mergedCounts });
  const proposal = propose(a, hubs);
  writeFileSync(join(OUT, 'settings.proposed.json'), JSON.stringify(proposal, null, 2));
  const hubNames = new Set(hubs.map((h) => h.name));
  const before = listingChars(recs.filter((r) => r.source !== 'rwrapper'), (r) => !r.flags.dmi);
  const after = hubs.reduce((n, h) => n + h.name.length + h.descChars + 6, 0) + listingChars(recs, (r) => r.pinned && !hubNames.has(r.name) && !r.flags.dmi);
  const stats = {
    builtAt: new Date().toISOString(), ms: Math.round(performance.now() - t0), cached, parsed,
    skills: recs.length, uniqueBodies: new Set(recs.map((r) => r.hash)).size, leaves: a.leaves.length,
    exactDuplicates: recs.filter((r) => r.dupOf).length, nearDuplicates: recs.filter((r) => r.altOf).length,
    mergedSources: recs.filter((r) => r.mergedInto).length, nonEnglish: recs.filter((r) => !r.latin).length,
    hubs: hubs.length, pins: a.pins, autoClusters: a.auto,
    listing: { beforeChars: before, afterChars: after, beforeTokens: tok(before), afterTokens: tok(after) },
    hubDetail: hubs, withWebsite: extra.length > 0, version: VERSION, ignored: scanned.recs.length - recs.length,
    install: recs.filter((r) => r.installFrom).map((r) => ({ n: r.folder, from: r.installFrom })),
  };
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(stats, null, 2));
  if (extra.length) writeFileSync(join(OUT, 'with-website'), '');
  return { stats, a, hubs };
}

function printStats(s) {
  console.log(`rwrapper build: ${s.skills} skills in ${s.ms} ms (${s.parsed} parsed, ${s.cached} from cache)`);
  console.log(`  unique bodies ${s.uniqueBodies} · exact dups ${s.exactDuplicates} · near dups ${s.nearDuplicates} · merged into r-skills ${s.mergedSources} · non-English ${s.nonEnglish}`);
  console.log(`  tree: ${s.hubs} hubs → ${s.leaves} canonical leaves`);
  for (const h of s.hubDetail) console.log(`    ${h.name.padEnd(10)} ${String(h.leaves).padStart(4)} leaves · desc ${h.descChars} chars · body ${k(h.bodyChars)} chars`);
  console.log(`  listed skills: pinned ${s.pins.length} (${s.pins.slice(0, 12).join(', ')}${s.pins.length > 12 ? ', …' : ''})`);
  console.log(`  skill listing: ~${k(s.listing.beforeTokens)} tokens of names+descriptions → ~${k(s.listing.afterTokens)} tokens`);
  console.log(`  output: ${OUT}`);
}

function staleness() {
  const m = join(OUT, 'manifest.json');
  if (!existsSync(m)) return true;
  const built = statSync(m).mtimeMs;
  for (const r of skillRoots(HOME)) {
    if (!existsSync(r.dir)) continue;
    if (statSync(r.dir).mtimeMs > built) return true;
    for (const d of readdirSync(r.dir)) { try { if (statSync(join(r.dir, d, 'SKILL.md')).mtimeMs > built) return true; } catch {} }
  }
  return false;
}
const HELP = `rwrapper ${VERSION}: a branching tree over every installed skill, built with zero model calls.

usage: rwrapper <command> [options]

setup
  install                     build with the website branch, apply, and add the Claude Code plugin
  uninstall                   undo everything apply did and remove the plugin
  apply                       install hubs (+ website r-skills), hide leaves from the listing, add Read rules
  undo                        put settings and skills back exactly as before apply

inspect
  doctor                      what the build found, what apply would change, and whether it is applied
  tree [section]              print the tree, or one section of it
  explain <skill>             where a skill sits, what it duplicates or merged into, and why
  route "<prompt>"            show what the router would suggest for a prompt
  eval [--json]               offline routing eval against a names-only baseline
  config                      show the config file path and the values in use

build
  build [--with-website]      scan, dedupe, classify, compile hubs + tree (touches nothing else)
  refresh                     rebuild in the background when a skill changed (SessionStart hook)
  route-hook                  UserPromptSubmit hook entry (reads JSON on stdin)

options
  --home <dir>                home folder to read .claude from (default: your home)
  --out <dir>                 where the tree is written (default: ~/.claude/rwrapper)
  --settings <file>           settings.json to change (default: ~/.claude/settings.json)
  -v, --version               print the version

env
  RWRAPPER_MIN_SCORE          hook threshold, beats config.json (default 13)
  RWRAPPER_HOME               same as --out
  RWRAPPER_USER_HOME          same as --home

docs: https://github.com/rehancodes-web/rwrapper`;

function need(file, what) {
  if (!existsSync(join(OUT, file))) { console.error(`rwrapper: no ${what} yet, run \`rwrapper build\` first`); process.exit(1); }
  return JSON.parse(readFileSync(join(OUT, file), 'utf8'));
}

function claude(args) {
  const r = spawnSync('claude', args, { stdio: 'inherit', shell: process.platform === 'win32' });
  return r.status === 0;
}

function explain(name) {
  if (!name) { console.error('usage: rwrapper explain <skill>'); process.exit(1); }
  const g = need('graph.json', 'graph');
  const node = new Map(g.nodes.map((n) => [n.id, n]));
  let n = node.get(name);
  if (!n) {
    const near = g.nodes.filter((x) => x.file_type === 'skill' && x.id.includes(name)).slice(0, 8).map((x) => x.id);
    console.error(`rwrapper: no skill called "${name}"${near.length ? `. close: ${near.join(', ')}` : ''}`);
    process.exit(1);
  }
  const out = g.links.filter((l) => l.source === name), inc = g.links.filter((l) => l.target === name);
  const parent = inc.find((l) => l.relation === 'contains');
  const up = out.find((l) => ['duplicate_of', 'near_duplicate_of', 'merged_into'].includes(l.relation));
  const s = existsSync(join(OUT, 'state.json')) ? JSON.parse(readFileSync(join(OUT, 'state.json'), 'utf8')) : null;
  const p = existsSync(join(OUT, 'settings.proposed.json')) ? JSON.parse(readFileSync(join(OUT, 'settings.proposed.json'), 'utf8')) : { skillOverrides: {} };
  console.log(`${name}`);
  if (n.description) console.log(`  ${n.description.slice(0, 200)}`);
  console.log(`  file      ${n.source_file || '-'}`);
  console.log(`  section   ${n.community_name}${parent ? `  (${node.get(parent.source)?.label || parent.source})` : ''}`);
  if (up) console.log(`  status    ${up.relation.replace(/_/g, ' ')} ${up.target}, so it is not routed to directly`);
  else if (n.pinned) console.log('  status    pinned, stays in the listing');
  else console.log(`  status    leaf, reached through its hub${p.skillOverrides[name] ? ' and hidden from the listing by apply' : ''}`);
  const dups = inc.filter((l) => ['duplicate_of', 'near_duplicate_of', 'merged_into'].includes(l.relation)).map((l) => `${l.source} (${l.relation.split('_')[0]})`);
  if (dups.length) console.log(`  absorbs   ${dups.slice(0, 12).join(', ')}${dups.length > 12 ? `, +${dups.length - 12}` : ''}`);
  const sim = [...out, ...inc].filter((l) => l.relation === 'similar_to').map((l) => (l.source === name ? l.target : l.source));
  if (sim.length) console.log(`  similar   ${[...new Set(sim)].slice(0, 6).join(', ')}`);
  console.log(`  applied   ${s ? 'yes' : 'no'}`);
}

function tree(only) {
  const g = need('graph.json', 'graph');
  const kids = new Map();
  const absorbed = new Set(g.links.filter((l) => ['duplicate_of', 'near_duplicate_of', 'merged_into'].includes(l.relation)).map((l) => l.source));
  for (const l of g.links) if (l.relation === 'contains' && !absorbed.has(l.target)) (kids.get(l.source) || kids.set(l.source, []).get(l.source)).push(l.target);
  const label = new Map(g.nodes.map((n) => [n.id, n.label]));
  const count = (id) => (kids.get(id) || []).reduce((a, c) => a + (kids.has(c) ? count(c) : 1), 0);
  const secs = (kids.get('rwrapper') || []).filter((s) => !only || s === `section:${only}` || label.get(s)?.startsWith(only));
  if (!secs.length) { console.error(`rwrapper: no section "${only}"`); process.exit(1); }
  for (const s of secs.sort((a, b) => count(b) - count(a))) {
    console.log(`${label.get(s)}  ${count(s)}`);
    const subs = (kids.get(s) || []).sort((a, b) => count(b) - count(a));
    subs.forEach((sub, i) => {
      const last = i === subs.length - 1;
      const leaves = kids.get(sub) || [];
      console.log(`  ${last ? '└' : '├'}─ ${(label.get(sub) || sub).split(' › ').pop()}  ${leaves.length}`);
      if (only) for (const l of leaves.slice(0, 40)) console.log(`  ${last ? ' ' : '│'}    ${l}`);
    });
  }
}

switch (cmd) {
  case 'version': console.log(VERSION); break;
  case 'build': { const { stats } = await build(); printStats(stats); break; }
  case 'doctor': {
    if (!existsSync(join(OUT, 'manifest.json'))) await build();
    const s = JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8'));
    printStats(s);
    const p = JSON.parse(readFileSync(join(OUT, 'settings.proposed.json'), 'utf8'));
    console.log(`\napply would: set ${Object.keys(p.skillOverrides).length} skills to user-invocable-only (still in the / menu), add ${p.permissions.allow.join(', ')},`);
    console.log(`  install ${s.hubs} hub skills${s.install.length ? ` and ${s.install.length} website r-skills` : ''} into ~/.claude/skills, and back up ${SETTINGS}.`);
    console.log(`  auto clusters in rmisc: ${Object.entries(s.autoClusters).map(([l, n]) => `${l}(${n})`).join(', ') || 'none'}`);
    const c = config();
    console.log(`  config: ${existsSync(configPath(OUT)) ? configPath(OUT) : 'defaults'} · hook ${c.hook ? 'on' : 'off'} · min score ${Number(process.env.RWRAPPER_MIN_SCORE) || c.minScore}${s.ignored ? ` · ${s.ignored} ignored` : ''}`);
    if (s.version && s.version !== VERSION) console.log(`  built by ${s.version}, running ${VERSION}: run \`rwrapper build\``);
    console.log(`  state: ${existsSync(join(OUT, 'state.json')) ? 'APPLIED' : 'not applied'}`);
    break;
  }
  case 'apply': case 'install': {
    if (cmd === 'install') { argv.push('--with-website'); writeDefaultConfig(OUT); }
    // applying twice re-syncs: take out exactly what the last apply added, then apply the new build
    const again = existsSync(join(OUT, 'state.json'));
    if (again) undo({ out: OUT });
    {
      const { stats } = await build();
      const proposal = JSON.parse(readFileSync(join(OUT, 'settings.proposed.json'), 'utf8'));
      const st = apply({ home: HOME, out: OUT, settingsFile: SETTINGS, proposal, hubsSrc: join(OUT, 'hubs'),
        extraSkills: stats.install.map((x) => ({ n: x.n, from: x.from })) });
      console.log(`${again ? 're-applied' : 'applied'}: ${st.addedOverrides.length} overrides, ${st.addedAllow.length} Read rules, ${st.installed.length} skills installed. Backup: ${st.backup}`);
    }
    if (cmd === 'install' && !flag('no-plugin')) {
      const ok = claude(['plugin', 'marketplace', 'add', 'rehancodes-web/rwrapper']) && claude(['plugin', 'install', 'rwrapper@rwrapper']);
      if (!ok) console.log('could not add the plugin with the `claude` CLI. the tree is applied; add the hooks later with:\n  claude plugin marketplace add rehancodes-web/rwrapper\n  claude plugin install rwrapper@rwrapper');
    }
    console.log('start a new Claude Code session to see the new listing. undo any time with: rwrapper undo');
    break;
  }
  case 'undo': case 'uninstall': {
    if (existsSync(join(OUT, 'state.json'))) { const st = undo({ out: OUT }); console.log(`undone: removed ${st.addedOverrides.length} overrides, ${st.addedAllow.length} rules, ${st.installed.length} installed skills.`); }
    else console.log('nothing applied, settings untouched');
    if (cmd === 'uninstall' && !flag('no-plugin')) claude(['plugin', 'uninstall', 'rwrapper@rwrapper']);
    break;
  }
  case 'refresh': {
    if (!existsSync(join(OUT, 'manifest.json')) || !staleness()) break;
    spawn(process.execPath, [fileURLToPath(import.meta.url), 'build', '--home', HOME, '--out', OUT], { detached: true, stdio: 'ignore' }).unref();
    break;
  }
  case 'route-hook': await runHook(OUT); break;
  case 'route': {
    if (!positional.length) { console.error('usage: rwrapper route "<prompt>"'); process.exit(1); }
    need('route.json', 'index');
    const res = route(positional.join(' '), loadRoute(OUT), { minScore: 0, k: 5 });
    if (!res?.hits?.length) console.log('no match');
    for (const h of res?.hits || []) console.log(`${h.score.toFixed(2).padStart(6)}  ${h.n.padEnd(34)} ${h.h} › ${h.u}`);
    break;
  }
  case 'explain': explain(positional[0]); break;
  case 'tree': tree(positional[0]); break;
  case 'config': {
    const c = config(); delete c.warnings;
    console.log(`${configPath(OUT)}${existsSync(configPath(OUT)) ? '' : ' (not created, defaults in use)'}`);
    console.log(JSON.stringify(c, null, 2));
    break;
  }
  case 'eval': { need('route.json', 'index'); const r = await evaluate({ root: ROOT, out: OUT, quiet: flag('json') }); if (flag('json')) console.log(JSON.stringify(r, null, 2)); break; }
  case 'help': console.log(HELP); break;
  default: console.error(`rwrapper: unknown command "${cmd}"\n`); console.log(HELP); process.exitCode = 1;
}
