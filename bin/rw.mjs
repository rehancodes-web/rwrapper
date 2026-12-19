#!/usr/bin/env node
// rwrapper CLI. Everything here runs locally with zero model calls.
import { homedir, tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync, readdirSync, unlinkSync, rmSync, cpSync, mkdtempSync } from 'node:fs';
import { readJSON, writeJSON } from '../lib/fsx.mjs';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { scanAll, skillRoots } from '../lib/scan.mjs';
import { analyze, loadUsage, pinsFromClaudeMd } from '../lib/analyze.mjs';
import { compile } from '../lib/compile.mjs';
import { SECTIONS } from '../lib/taxonomy.mjs';
import { propose, apply, undo, listingChars } from '../lib/settings.mjs';
import { runHook, route, loadRoute, codexContext } from '../lib/route.mjs';
import { evaluate } from '../lib/eval.mjs';
import { scanSkills, isQuarantined, quarantineIndex, ruleWhy } from '../lib/safety.mjs';
import { loadConfig, configPath, writeDefaultConfig, ignored } from '../lib/config.mjs';
import { learn } from '../lib/learn.mjs';
import { lintSkills, budget, RULES } from '../lib/lint.mjs';
import { findConflicts, rivalsIndex, runRivalHook, suggestedPrefer } from '../lib/conflicts.mjs';
import { startFlow, findFlow, loadFlow, markDone, markSkip, sendBack, redo, stopFlow, statusLines, flowText, playbooks } from '../lib/flow.mjs';

// one plain line for anything that goes wrong, not a stack trace. RWRAPPER_DEBUG=1 shows the stack
const fail = (e) => { console.error('rwrapper: ' + (e?.message || e)); if (process.env.RWRAPPER_DEBUG) console.error(e?.stack); process.exit(1); };
process.on('uncaughtException', fail);
process.on('unhandledRejection', fail);

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
const argv = process.argv.slice(2);
const cmd = argv[0] && !argv[0].startsWith('--') ? argv.shift() : (argv.includes('--version') || argv.includes('-v') ? 'version' : 'help');
const flag = (n) => argv.includes('--' + n);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const VALUED = new Set(['--home', '--out', '--settings', '--days', '--min', '--note', '--dir', '--prompts']);
const positional = argv.filter((a, i) => !a.startsWith('--') && !VALUED.has(argv[i - 1]));

const HOME = opt('home', process.env.RWRAPPER_USER_HOME || homedir());
const codex = flag('codex');
const codexDir = resolve(!opt('home') && !process.env.RWRAPPER_USER_HOME && process.env.CODEX_HOME || join(HOME, '.codex'));
const OUT = opt('out', process.env.RWRAPPER_HOME || join(codex ? codexDir : join(HOME, '.claude'), 'rwrapper'));
const codexRoot = join(codexDir, 'skills');
const manifestFile = join(OUT, 'manifest.json');
const codexCommands = new Set(['build', 'tree', 'route', 'find', 'eval', 'explain', 'report', 'safety', 'config', 'conflicts', 'version', 'help']);
const codexSetup = codex && ['install', 'uninstall'].includes(cmd);
if (codex && !codexSetup && !codexCommands.has(cmd)) fail(new Error(`--codex does not support ${cmd}. Use build --codex to index skills.`));
if (flag('out') || process.env.RWRAPPER_HOME || codex) {
  const previous = readJSON(manifestFile, null);
  if (previous?.codexRoot && !codexSetup && !codexCommands.has(cmd)) fail(new Error('This output belongs to a Codex library. Choose a separate --out for Claude.'));
  if (codex && previous && previous.codexRoot !== codexRoot) fail(new Error('This output belongs to another library. Choose a separate --out for Codex.'));
}
const SETTINGS = opt('settings', join(HOME, '.claude', 'settings.json'));
const WEB = join(ROOT, 'branches', 'website', 'skills');
const k = (n) => (n / 1000).toFixed(1) + 'k';
const tok = (chars) => Math.round(chars / 4);

function config() {
  try { const c = loadConfig(OUT); for (const w of c.warnings) console.error('rwrapper config: ' + w); return c; }
  catch (e) { console.error('rwrapper: ' + e.message); process.exit(1); }
}

// a build from an older copy (a session still running the old plugin, rebuilding in the background
// while a newer version installs) must not overwrite a tree a newer version wrote. --force overrides
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
function olderThanTree() {
  try { const v = JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8')).version; return v && newer(v, VERSION) ? v : null; } catch { return null; }
}

async function build() {
  if (!codex && readJSON(manifestFile, null)?.codexRoot) throw new Error('Use --codex to rebuild this Codex index.');
  if (codex) readdirSync(codexRoot); // fail before replacing an index if the library is inaccessible
  const t0 = performance.now();
  const ahead = !flag('force') && olderThanTree();
  if (ahead) { console.error(`rwrapper ${VERSION} left the tree alone: it was built by ${ahead}, which is newer. update this copy, or pass --force`); process.exit(0); }
  const cfg = config();
  const extra = !codex && (flag('with-website') || cfg.website || existsSync(join(OUT, 'with-website'))) ? [{ dir: WEB, prefix: '', source: 'rwrapper' }] : [];
  const roots = codex ? [{ dir: codexRoot, prefix: '', source: 'user' }] : skillRoots(HOME);
  const scanned = await scanAll(HOME, join(OUT, 'cache.json'), extra, roots);
  const { cached, parsed, skipped = [] } = scanned;
  // rwrapper's own hubs, installed into the skills folder by apply, are not skills to sort
  const ownHub = (r) => /^r[a-z0-9-]+$/.test(r.name) && /^Hub for .+ load (it )?before .+Routes to /.test(r.desc || '');
  const guides = codex ? readJSON(join(OUT, 'native-hubs.json')) : {};
  const recs = scanned.recs.filter((r) => !ignored(r.name, cfg.ignore) && !ownHub(r) && !Object.hasOwn(guides, r.name)
    && !(codex && r.name === 'rwrapper-webdev' && r.desc.startsWith('Build or redesign websites, web apps, dashboards')));
  const skillsDir = join(HOME, '.claude', 'skills');
  if (!flag('in-place')) for (const r of recs) if (r.source === 'rwrapper') { r.installFrom = dirname(r.file); r.file = join(skillsDir, r.folder, 'SKILL.md'); }
  const usage = codex ? {} : loadUsage(HOME);
  for (const r of recs) r.usage = usage[r.name] || 0;
  const merged = JSON.parse(readFileSync(join(ROOT, 'branches', 'website', 'merged.json'), 'utf8'));
  const names = new Set(recs.map((r) => r.name));
  const userPins = existsSync(join(OUT, 'pins.txt')) ? readFileSync(join(OUT, 'pins.txt'), 'utf8').split(/\s+/).filter(Boolean) : [];
  const pins = [...(codex ? [] : pinsFromClaudeMd(HOME, names)), ...userPins, ...cfg.pins.filter((n) => names.has(n))];
  const a = analyze(recs, { usage, merged, pins, nearDup: cfg.nearDuplicate, alsoRatio: cfg.alsoRatio });
  mkdirSync(OUT, { recursive: true });
  const mergedCounts = Object.fromEntries(Object.entries(merged).map(([n, s]) => [n, s.length]));
  // same-job rivals the user ranked: the loser leaves the router, its name becomes an alias of the winner
  for (const [loser, winner] of Object.entries(cfg.prefer)) {
    const W = a.leaves.find((r) => r.name === winner);
    if (!W || !a.leaves.some((r) => r.name === loser)) continue;
    a.leaves = a.leaves.filter((r) => r.name !== loser);
    W.alts = [...(W.alts || []), loser];
  }
  // local safety scan: a skill with a high-severity finding leaves the hubs, the router and the listing
  const scan = flag('no-safety') ? {} : scanSkills(recs, join(OUT, 'safety-cache.json'));
  const quarantined = Object.keys(scan).filter((n) => isQuarantined(scan[n], cfg.trust, n, cfg.strictSafety));
  const qset = new Set(quarantined);
  if (qset.size) {
    a.leaves = a.leaves.filter((r) => !qset.has(r.name));
    a.pins = a.pins.filter((n) => !qset.has(n));
    for (const r of recs) if (qset.has(r.name)) r.pinned = false;
  }
  const findings = Object.fromEntries(Object.entries(scan).filter(([, e]) => e.findings.length));
  writeFileSync(join(OUT, 'safety.json'), JSON.stringify({ scanned: Object.keys(scan).length, quarantined, trusted: cfg.trust, findings }, null, 2));
  const qidx = quarantineIndex(scan, cfg.trust, cfg.strictSafety);
  if (Object.keys(qidx).length) writeFileSync(join(OUT, 'quarantine.json'), JSON.stringify(qidx));
  else if (existsSync(join(OUT, 'quarantine.json'))) unlinkSync(join(OUT, 'quarantine.json'));
  // size hub descriptions so hubs + pinned skills fit the listing budget, with 10% to spare
  const fraction = codex ? 0.01 : budget(SETTINGS, 0).fraction;
  const hubNamesPre = new Set(a.leaves.map((r) => r.section).filter(Boolean)).size || 1; // hubs this library will actually get
  const pinChars = listingChars(recs, (r) => a.pins.includes(r.name) && !r.flags.dmi);
  const target = Math.floor(cfg.contextWindow * fraction * 4 * 0.9);
  const hubDescChars = Math.max(160, Math.min(1000, Math.floor((target - pinChars) / hubNamesPre) - 20));
  const learned = existsSync(join(OUT, 'learned.json')) ? JSON.parse(readFileSync(join(OUT, 'learned.json'), 'utf8')).aliases || {} : {};
  const { hubs } = compile(a, { out: OUT, home: HOME, root: ROOT, mergedCounts, learned, hubDescChars });
  const proposal = propose(a, hubs, { readRules: cfg.readRules });
  if (!codex) writeFileSync(join(OUT, 'settings.proposed.json'), JSON.stringify(proposal, null, 2));
  const hubNames = new Set(hubs.map((h) => h.name));
  const before = listingChars(recs.filter((r) => r.source !== 'rwrapper'), (r) => !r.flags.dmi);
  const after = hubs.reduce((n, h) => n + h.name.length + h.descChars + 6, 0) + listingChars(recs, (r) => r.pinned && !hubNames.has(r.name) && !r.flags.dmi);
  const stats = {
    ...(codex ? { codexRoot } : {}),
    builtAt: new Date().toISOString(), ms: Math.round(performance.now() - t0), cached, parsed,
    skills: recs.length, uniqueBodies: new Set(recs.map((r) => r.hash)).size, leaves: a.leaves.length,
    exactDuplicates: recs.filter((r) => r.dupOf).length, nearDuplicates: recs.filter((r) => r.altOf).length,
    mergedSources: recs.filter((r) => r.mergedInto).length, nonEnglish: recs.filter((r) => !r.latin).length,
    hubs: hubs.length, pins: a.pins, autoClusters: a.auto, grownHubs: (a.autoSections || []).map((s) => s.hub), foldedHubs: a.folded || [],
    listing: { beforeChars: before, afterChars: after, beforeTokens: tok(before), afterTokens: tok(after) },
    safety: { scanned: Object.keys(scan).length, flagged: Object.keys(findings).length, quarantined },
    hubDetail: hubs, skipped, withWebsite: extra.length > 0, version: VERSION, ignored: scanned.recs.length - recs.length,
    install: recs.filter((r) => r.installFrom).map((r) => ({ n: r.folder, from: r.installFrom })),
  };
  writeJSON(manifestFile, stats);
  if (codex && (flag('native-hubs') || existsSync(join(OUT, 'native-hubs.json')))) {
    const { syncGuides } = await import('../lib/codex.mjs');
    syncGuides(codexDir, OUT);
  }
  const rt0 = JSON.parse(readFileSync(join(OUT, 'route.json'), 'utf8'));
  const fullDocs = { docs: [...rt0.docs, ...recs.filter((r) => cfg.prefer[r.name]).map((r) => ({ n: r.name, p: r.file.replace(/\\/g, '/') }))] };
  const rivals = rivalsIndex(fullDocs, cfg.prefer);
  if (Object.keys(rivals).length) writeFileSync(join(OUT, 'rivals.json'), JSON.stringify(rivals));
  else if (existsSync(join(OUT, 'rivals.json'))) unlinkSync(join(OUT, 'rivals.json'));
  if (extra.length) writeFileSync(join(OUT, 'with-website'), '');
  return { stats, a, hubs };
}

function printStats(s) {
  console.log(`rwrapper build: ${s.skills} skills in ${s.ms} ms (${s.parsed} parsed, ${s.cached} from cache)`);
  console.log(`  unique bodies ${s.uniqueBodies} · exact dups ${s.exactDuplicates} · near dups ${s.nearDuplicates} · merged into r-skills ${s.mergedSources} · non-English ${s.nonEnglish}`);
  console.log(`  tree: ${s.hubs} hubs → ${s.leaves} canonical leaves`);
  if (s.grownHubs?.length) console.log(`  new hubs grown from your skills: ${s.grownHubs.join(', ')}`);
  if (s.foldedHubs?.length) console.log(`  too small for their own hub, moved into rmisc: ${s.foldedHubs.join(', ')}`);
  for (const h of s.hubDetail) console.log(`    ${h.name.padEnd(10)} ${String(h.leaves).padStart(4)} leaves · desc ${h.descChars} chars · body ${k(h.bodyChars)} chars`);
  console.log(`  listed skills: pinned ${s.pins.length} (${s.pins.slice(0, 12).join(', ')}${s.pins.length > 12 ? ', …' : ''})`);
  console.log(`  skill listing: ~${k(s.listing.beforeTokens)} tokens of names+descriptions → ~${k(s.listing.afterTokens)} tokens`);
  if (s.skipped?.length) console.log(`  skipped ${s.skipped.length} skill${s.skipped.length > 1 ? 's' : ''} that could not be read: ${s.skipped.slice(0, 5).map((x) => `${x.name} (${x.error.split(':')[0]})`).join(', ')}${s.skipped.length > 5 ? ', …' : ''}`);
  if (s.safety) console.log(`  safety: ${s.safety.scanned} skill folders scanned · ${s.safety.flagged} with findings · ${s.safety.quarantined.length} quarantined${s.safety.quarantined.length ? ' (' + s.safety.quarantined.slice(0, 6).join(', ') + ')' : ''}`);
  console.log(`  output: ${OUT}`);
}

function staleness() {
  try { return isStale(); } catch { return true; } // can't tell: rebuild, it's cheap with the cache
}
function isStale() {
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
    [--no-website]            skip the 20 website skills and their scripts, only sort what you have
    [--follow]                let the plugin's hooks update to each new tagged release (default: pinned to this version)
    [--graphify]              also install graphify (a code graph Claude queries instead of reading files)
  uninstall                   undo everything apply did and remove the plugin
  apply                       install hubs (+ website r-skills), hide leaves from the listing, add Read rules
  undo                        put settings and skills back exactly as before apply
  pack [list]                 public skill packs rwrapper can fetch, by domain, and which you have
  pack add [all|domain|id]    fetch packs from their GitHub repos with git, then graph everything (pack add code data)
  pack remove [id ...]        take out exactly the skill folders a pack added
  pack no                     stay with your own skills, rwrapper stops offering the packs
    [--apply]                 with pack add or pack no: also apply the tree if it isn't applied yet
    [--latest]                with pack add: take each repo's newest commit instead of the one rwrapper scanned
  demo                        see the hubs, token savings and routing on your library before installing, changes nothing
  report                      numbers only (no skill names or prompts) to paste into a github issue
  graphify [on|off]           optional: install graphify (a code graph Claude queries), or remove it again

inspect
  doctor                      what the build found, what apply would change, and whether it is applied
  tree [section]              print the tree, or one section of it
  explain <skill>             where a skill sits, what it duplicates or merged into, and why
  find "<words>" ["<more>"]   search every skill, several wordings at once
  route "<prompt>"            show what the router would suggest for a prompt
  eval [--json] [--prompts f] offline routing eval against a names-only baseline
  config                      show the config file path and the values in use
  learn [--days 90] [--apply] score the hook on your own past sessions, learn aliases, suggest a threshold
    [--yes]                   say yes to reading your session logs (asked once, then remembered)
  lint [--all]                oversized skills, cut or vague descriptions, and the listing budget
  conflicts [--all]           same-job skills worded differently that compete for the same prompts
  prefer <winner> <loser>     pick which of two rivals wins (loser leaves the router, a hook warns if it loads)
  prefer --suggested [--min .85]  take every suggested winner at that score or above
  safety [--all] [--json]     scan every skill folder for injection, hidden text, pipe-to-shell and exfil tricks
  trust <skill>               you checked a quarantined skill by hand: let it back in (untrust <skill> reverses it)

flow (a tracked playbook run for one project, kept in .rwrapper/flow.json)
  flow start [web] [--force]  start the playbook here. the hook then names the next stage on every prompt
  flow                        where the run is, stage by stage
  flow done [n] [--note ..]   the stage in progress (or n) is finished, move on
  flow back <n> --note ".."   a check found a problem from stage n: reopen it, then run the check again
  flow redo <n> [--note ..]   redesign or restyle: run stage n and everything after it again
  flow skip [n] --note ".."   leave a stage out, with the reason
  flow stop                   delete the run
  flow [..] --dir <project>   use another project folder (default: here)

build
  build [--with-website]      scan, dedupe, classify, compile hubs + tree (touches nothing else)
  refresh                     rebuild in the background when a skill changed (SessionStart hook)
  route-hook                  UserPromptSubmit hook entry (reads JSON on stdin)

options
  --codex                     install/uninstall Codex prompt routing or build, tree, route, eval, safety
  --native-hubs               add native skill guides for each Codex hub on build or install
  --home <dir>                home folder containing .claude or .codex (default: your home)
  --out <dir>                 where the tree is written (default: ~/.claude/rwrapper)
  --settings <file>           settings.json to change (default: ~/.claude/settings.json)
  -v, --version               print the version

env
  RWRAPPER_MIN_SCORE          hook threshold, beats config.json (default 13)
  RWRAPPER_HOME               same as --out
  RWRAPPER_USER_HOME          same as --home
  RWRAPPER_DEBUG=1            print the full error when a command fails

docs: https://github.com/rehancodes-web/rwrapper`;

function printLearn(r, cur) {
  const pct = (a, b) => (b ? Math.round((100 * a) / b) + '%' : '-');
  console.log(`rwrapper learn: ${r.turns} prompts in ${r.files} sessions from the last ${r.days} days, ${r.withSkill} of them used a skill`);
  if (!r.turns) return console.log('  no sessions found yet. use Claude Code for a while and run this again');
  console.log(`
the hook so far`);
  console.log(`  named a skill on ${r.hook.routed} prompts: followed ${r.hook.followed} (${pct(r.hook.followed, r.hook.routed)}), ignored ${r.hook.ignored}`);
  console.log(`  stayed quiet while a skill got used anyway: ${r.hook.missed}`);
  const c = r.replay.current, s = r.replay.suggested;
  console.log(`
replaying your prompts on today's index`);
  console.log(`  minScore ${cur}: ${c.tp} right, ${c.fp} with no skill used after (${pct(c.tp, c.tp + c.fp)} used), ${c.quiet} quiet when a skill was used`);
  if (r.replay.evidence.hits < r.replay.evidence.needed) console.log(`  not enough evidence to retune yet: ${r.replay.evidence.hits} prompts where the hook would name the skill you then used, ${r.replay.evidence.needed} needed`);
  else console.log(`  minScore ${s.t}: ${s.tp} right, ${s.fp} wrong (${pct(s.tp, s.tp + s.fp)} right)${s.t === cur ? '  ← already the best' : '  ← suggested'}`);
  console.log(`
aliases (your words for skills the index missed)`);
  console.log(`  ${r.aliasCount} words for ${Object.keys(r.aliases).length} skills${Object.keys(r.aliases).length ? ': ' + Object.entries(r.aliases).slice(0, 5).map(([n, t]) => `${n} ← ${t.slice(0, 4).join(' ')}`).join(' · ') : ''}`);
  if (r.holdout.n) console.log(`  checked on your newest ${r.holdout.n} prompts that used a skill: right skill in the top 3 went ${r.holdout.before} → ${r.holdout.after}${r.holdout.kept ? '' : ', so none are kept'}`);
  console.log(`
usage`);
  console.log(`  ${r.usedSkills} skills used, ${r.neverUsed} never. most used: ${r.top.map(([n, k]) => `${n} ${k}`).join(', ')}`);
  if (r.unusedPins.length) console.log(`  listed every session but not used in ${r.days} days: ${r.unusedPins.slice(0, 15).join(', ')}${r.unusedPins.length > 15 ? ` +${r.unusedPins.length - 15}` : ''}`);
}

function printBudget(b, win = 200000) {
  const k = (n) => (n / 1000).toFixed(1) + 'k';
  console.log(`  listing budget (${b.fraction * 100}% of context${b.set ? ', from settings.json' : ', the default'}): ` +
    b.windows.map((w) => `${k(w.budget)} tokens on a ${w.window / 1000}k window${w.fits ? '' : ' (over, some descriptions get cut)'}${w.window === win ? ' ← yours' : ''}`).join(' · ') +
    ` · yours after apply ~${k(b.listingTokens)}`);
}

function need(file, what) {
  if (!existsSync(join(OUT, file))) { console.error(`rwrapper: no ${what} yet, run \`rwrapper build\` first`); process.exit(1); }
  return JSON.parse(readFileSync(join(OUT, file), 'utf8'));
}

// claude is a .cmd shim on Windows, so it needs a shell there. Node warns when args go to a shell
// separately (DEP0190), so on Windows the fixed, quote-free args are joined into one command line.
// rebuild and (re)apply, so the listing matches the library. undo stays exact: undo first, then apply
// after a pack download: say in plain words which new skills the safety scan held back and why
function explainQuarantine(added) {
  const f = join(OUT, 'safety.json');
  if (!existsSync(f)) return;
  const r = JSON.parse(readFileSync(f, 'utf8'));
  const held = r.quarantined.filter((n) => added.has(n) || added.has(n.split(':').pop()));
  if (!held.length) { console.log('safety scan: none of the new skills were held back'); return; }
  const why = {};
  for (const n of held) for (const x of r.findings[n]?.findings || []) if (x.sev === 'high') (why[x.rule] ||= []).push(n);
  console.log(`\nsafety scan held back ${held.length} of the new skills. they stay in the / menu, but the hubs, router and listing leave them out until you look:`);
  for (const [rule, names] of Object.entries(why)) console.log(`  ${ruleWhy(rule)}: ${[...new Set(names)].slice(0, 6).join(', ')}${names.length > 6 ? ` and ${names.length - 6} more` : ''}`);
  console.log('security packs trip this a lot because they describe attacks on purpose. rwrapper safety shows the exact file and line, and rwrapper trust <skill> lets one in after you read it');
}

async function syncTree() {
  if (existsSync(join(OUT, 'state.json'))) undo({ out: OUT });
  const { stats } = await build();
  const proposal = JSON.parse(readFileSync(join(OUT, 'settings.proposed.json'), 'utf8'));
  const st2 = apply({ home: HOME, out: OUT, settingsFile: SETTINGS, proposal, hubsSrc: join(OUT, 'hubs'), extraSkills: stats.install.map((x) => ({ n: x.n, from: x.from })) });
  printStats(stats);
  console.log(`applied: ${st2.addedOverrides.length} skills moved under ${stats.hubs} hubs. start a new session to see them`);
}

function claude(args, quiet = false) {
  const stdio = quiet ? 'ignore' : 'inherit';
  const r = process.platform === 'win32'
    ? spawnSync(['claude', ...args.map((a) => (/[\s&|<>^"]/.test(a) ? `"${a.replace(/"/g, '')}"` : a))].join(' '), { stdio, shell: true })
    : spawnSync('claude', args, { stdio });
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

if (codexSetup) {
  const { configureCodex, syncGuides } = await import('../lib/codex.mjs');
  const remove = cmd === 'uninstall';
  if (!remove) {
    if (flag('no-safety')) throw new Error('Codex prompt routing requires the safety scan.');
    printStats((await build()).stats);
  }
  const file = configureCodex({ dir: codexDir, root: ROOT, out: OUT, remove });
  if (remove) syncGuides(codexDir, OUT, true);
  console.log(remove ? `Removed rwrapper prompt routing from ${file}` :
    `Configured rwrapper in ${file}. Review and trust UserPromptSubmit in Codex /hooks.`);
} else switch (cmd) {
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
    printBudget(budget(SETTINGS, s.listing.afterTokens), c.contextWindow);
    console.log(`  state: ${existsSync(join(OUT, 'state.json')) ? 'APPLIED' : 'not applied'}`);
    break;
  }
  case 'apply': case 'install': {
    if (cmd === 'install') {
      writeDefaultConfig(OUT);
      // the website branch is 20 combined skills with their sources, scripts included. say so, and
      // let people who only want the router skip it
      if (flag('no-website')) { console.log('skipping the website branch (--no-website)'); rmSync(join(OUT, 'with-website'), { force: true }); }
      else {
        argv.push('--with-website');
        const files = [], walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) e.isDirectory() ? walk(join(d, e.name)) : files.push(e.name); };
        walk(WEB);
        const scripts = files.filter((f) => /\.(py|ts|js|mjs|cjs|sh|ps1)$/.test(f)).length;
        console.log(`adding the website branch: ${readdirSync(WEB).length} skills, ${files.length} files (${scripts} of them scripts, none run by rwrapper). skip it with --no-website`);
      }
    }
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
    if (cmd === 'install') {
      // graphify is a separate tool, so it only comes along when asked for. one that's already there stays
      const { installGraphify, acceptGraphify } = await import('../lib/graphify.mjs');
      if (flag('no-graphify')) writeFileSync(join(OUT, 'graphify.json'), JSON.stringify({ declined: true }));
      else if (flag('graphify')) {
        if (resolve(HOME) !== resolve(homedir())) console.log('skipping graphify: it installs into your real home, not --home');
        else {
          const cf = configPath(OUT); writeJSON(cf, { ...readJSON(cf), graphify: true });
          acceptGraphify(OUT);
          console.log(installGraphify(OUT, HOME));
        }
      }
    }
    if (cmd === 'install') {
      const { loadPacks, PACKS, PACK_SKILLS, PACK_MB, GROUPS } = await import('../lib/packs.mjs');
      const m = JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8'));
      const own = m.skills - (m.install?.length || 0);
      const lim = config().smallLibrary;
      if (lim && own < lim && !loadPacks(OUT).decision) {
        console.log(`\nyou have ${own} skill${own === 1 ? '' : 's'} of your own.`);
        console.log(`rwrapper can fetch ${PACKS.length} free, open source skill packs, ${PACK_SKILLS} skills and about ${PACK_MB} MB, and graph them with yours. by domain:`);
        for (const g of GROUPS) console.log(`  ${g.id.padEnd(9)} ${String(g.n).padStart(4)} skills ${String(g.mb).padStart(3)} MB  ${g.what}`);
        console.log('  rwrapper pack add all          fetch everything (recommended)');
        console.log('  rwrapper pack add code data    fetch some domains (or single packs, see pack list)');
        console.log('  rwrapper pack no               keep it to your own skills');
        console.log('Claude will also ask you once in your next session.');
      }
    }
    if (cmd === 'install' && !flag('no-plugin')) {
      let ok;
      if (!flag('follow')) {
        // default: the hooks run a copy of exactly this version, registered as a local marketplace, so
        // no code reaches your hooks until you run install again. --follow opts into new releases
        const dir = join(OUT, 'pinned', VERSION);
        rmSync(dir, { recursive: true, force: true });
        for (const f of [...JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).files, 'package.json']) {
          if (existsSync(join(ROOT, f))) cpSync(join(ROOT, f), join(dir, f), { recursive: true });
        }
        // the published marketplace.json points at a GitHub commit: the copy installs itself instead
        const mf = join(dir, '.claude-plugin', 'marketplace.json');
        const mk = JSON.parse(readFileSync(mf, 'utf8'));
        for (const p of mk.plugins) if (p.name === 'rwrapper') p.source = './';
        writeFileSync(mf, JSON.stringify(mk, null, 2));
        claude(['plugin', 'marketplace', 'remove', 'rwrapper'], true); // the GitHub one, if added before
        ok = claude(['plugin', 'marketplace', 'add', dir]) && claude(['plugin', 'install', 'rwrapper@rwrapper']);
        if (ok) console.log(`plugin pinned to ${VERSION} from ${dir}. nothing changes until you run install again (or install --follow for new releases)`);
      } else {
        // the marketplace pins each release's tagged commit, so this follows releases, never raw main.
        // install leaves an older copy in place, so update right after
        claude(['plugin', 'marketplace', 'remove', 'rwrapper'], true); // a local pinned one, if added before
        ok = claude(['plugin', 'marketplace', 'add', 'rehancodes-web/rwrapper']) && claude(['plugin', 'install', 'rwrapper@rwrapper'])
          && claude(['plugin', 'update', 'rwrapper@rwrapper']);
        if (ok) console.log('plugin follows tagged releases of rehancodes-web/rwrapper (what changed: https://github.com/rehancodes-web/rwrapper/blob/main/CHANGELOG.md). run install without --follow to pin again');
      }
      if (!ok) console.log('could not add the plugin with the `claude` CLI. the tree is applied; add the hooks later with:\n  claude plugin marketplace add rehancodes-web/rwrapper\n  claude plugin install rwrapper@rwrapper');
    }
    console.log('start a new Claude Code session to see the new listing. undo any time with: rwrapper undo');
    break;
  }
  case 'undo': case 'uninstall': {
    if (existsSync(join(OUT, 'state.json'))) { const st = undo({ out: OUT }); console.log(`undone: removed ${st.addedOverrides.length} overrides, ${st.addedAllow.length} rules, ${st.installed.length} installed skills.`); }
    else console.log('nothing applied, settings untouched');
    if (cmd === 'uninstall' && !flag('no-plugin')) claude(['plugin', 'uninstall', 'rwrapper@rwrapper']);
    if (cmd === 'uninstall' && !flag('no-graphify')) { const { uninstallGraphify } = await import('../lib/graphify.mjs'); const m = uninstallGraphify(OUT); if (m) console.log(m); }
    if (cmd === 'uninstall' && existsSync(OUT)) console.log(`your settings backups and the build are still in ${OUT}. delete that folder to remove every trace`);
    break;
  }
  case 'refresh': {
    if (!existsSync(join(OUT, 'manifest.json')) || !staleness()) break;
    spawn(process.execPath, [fileURLToPath(import.meta.url), 'build', '--home', HOME, '--out', OUT], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    break;
  }
  case 'route-hook': await runHook(OUT); break;
  case 'rival-hook': await runRivalHook(OUT); break;
  case 'conflicts': {
    const { a } = await build();
    const pairs = findConflicts(a, loadRoute(OUT));
    if (flag('json')) { console.log(JSON.stringify(pairs, null, 2)); break; }
    const prefer = config().prefer;
    const open = pairs.filter((p) => !prefer[p.a] && !prefer[p.b]);
    console.log(`rwrapper conflicts: ${pairs.length} pairs of same-job skills, ${pairs.length - open.length} already decided`);
    for (const p of open.slice(0, flag('all') ? open.length : 20)) console.log(`  ${p.score.toFixed(2)}  ${p.a.padEnd(36)} vs  ${p.b.padEnd(36)} ${p.section} › ${p.sub}`);
    if (open.length) console.log(`\nor take every suggestion at 0.85+ in one go: rwrapper prefer --suggested`);
    if (open.length) console.log(`
the left one is the suggested winner (English, used more, no -2 style suffix). keep it with:
  rwrapper prefer ${open[0].a} ${open[0].b}`);
    break;
  }
  case 'prefer': {
    if (flag('suggested')) {
      const min = Number(opt('min', 0.85));
      const { a } = await build();
      const pick = suggestedPrefer(findConflicts(a, loadRoute(OUT)), min);
      const cf = configPath(OUT);
      const raw = readJSON(cf);
      const before = Object.keys(raw.prefer || {}).length;
      raw.prefer = { ...pick, ...(raw.prefer || {}) }; // your own picks win
      writeJSON(cf, raw);
      await build();
      console.log(`took ${Object.keys(raw.prefer).length - before} suggested winners at score ${min}+, they are in "prefer" in ${cf}. losers leave the router and stay in the / menu`);
      break;
    }
    const [winner, loser] = positional;
    if (!winner || !loser || winner === loser) { console.error('usage: rwrapper prefer <winner> <loser>'); process.exit(1); }
    const rt = need('route.json', 'index');
    const known = new Set([...rt.docs.map((d) => d.n), ...Object.keys(config().prefer)]);
    for (const n of [winner, loser]) if (!known.has(n)) { console.error(`rwrapper: no skill called "${n}"`); process.exit(1); }
    const cf = configPath(OUT);
    const raw = readJSON(cf);
    raw.prefer = { ...(raw.prefer || {}), [loser]: winner };
    delete raw.prefer[winner];
    writeJSON(cf, raw);
    await build();
    console.log(`${winner} now wins over ${loser}. ${loser} is out of the router, and a hook will flag it if it gets loaded. undo by removing it from "prefer" in ${cf}`);
    break;
  }
  case 'safety': {
    const saved = readJSON(manifestFile, null);
    if (!codex && saved?.codexRoot) console.error('Showing the saved Codex scan. Run safety --codex to refresh.');
    else await build();
    const r = JSON.parse(readFileSync(join(OUT, 'safety.json'), 'utf8'));
    if (flag('json')) { console.log(JSON.stringify(r, null, 2)); break; }
    const ents = Object.entries(r.findings);
    console.log(`rwrapper safety: ${r.scanned} skill folders scanned, ${ents.length} with findings, ${r.quarantined.length} quarantined${r.trusted.length ? `, ${r.trusted.length} trusted by you` : ''}`);
    const show = (n, e) => { for (const f of e.findings) console.log(`    ${f.sev.padEnd(6)} ${f.rule.padEnd(18)} ${f.file}:${f.line}  ${f.snippet.slice(0, 90)}`); };
    if (r.quarantined.length) { console.log('\nquarantined (out of the hubs, router and listing, still in the / menu):'); for (const n of r.quarantined) { console.log('  ' + n); show(n, r.findings[n]); } }
    const rest = ents.filter(([n]) => !r.quarantined.includes(n));
    if (rest.length) { console.log('\nreported only (medium, or trusted):'); for (const [n, e] of rest.slice(0, flag('all') ? rest.length : 15)) { console.log('  ' + n); show(n, e); } if (!flag('all') && rest.length > 15) console.log(`  … ${rest.length - 15} more, see all with --all`); }
    if (r.quarantined.length) console.log(`\nchecked one by hand and it's fine? rwrapper trust ${r.quarantined[0]}`);
    console.log('\npattern matching only: a clean scan is not a guarantee, read skills from sources you do not know before installing them');
    break;
  }
  case 'trust': case 'untrust': {
    const name = positional[0];
    if (!name) { console.error(`usage: rwrapper ${cmd} <skill>`); process.exit(1); }
    const cf = configPath(OUT);
    const raw = readJSON(cf);
    const set = new Set(raw.trust || []);
    if (cmd === 'trust') set.add(name); else set.delete(name);
    raw.trust = [...set];
    mkdirSync(OUT, { recursive: true });
    writeJSON(cf, raw);
    await build();
    console.log(cmd === 'trust' ? `${name} is trusted: the scan still reports it but no longer quarantines it. run rwrapper apply to update the listing` : `${name} is no longer trusted`);
    break;
  }
  case 'find': {
    if (!positional.length) { console.error('usage: rwrapper find "<what you need>" ["<the same in other words>" ...]'); process.exit(1); }
    need('route.json', 'index');
    const { findText } = await import('../lib/find.mjs');
    const { loadIndex } = await import('../lib/fastindex.mjs');
    console.log(findText(positional, loadIndex(OUT) || loadRoute(OUT)));
    break;
  }
  case 'route': {
    if (!positional.length) { console.error('usage: rwrapper route "<prompt>"'); process.exit(1); }
    need('route.json', 'index');
    const rt = loadRoute(OUT);
    const prompt = positional.join(' ');
    if (codex && flag('plan')) {
      const cfg = config();
      console.log((await codexContext(prompt, rt, cfg)) || 'no match');
      break;
    }
    const res = route(prompt, rt, { minScore: 0, k: 5 });
    if (!res?.hits?.length) console.log('no match');
    for (const h of res?.hits || []) console.log(`${h.score.toFixed(2).padStart(6)}  ${h.n.padEnd(34)} ${h.h} › ${h.u}`);
    break;
  }
  case 'explain': explain(positional[0]); break;
  case 'lint': {
    const { a, stats } = await build();
    const found = lintSkills(a.leaves);
    if (flag('json')) { console.log(JSON.stringify({ skills: a.leaves.length, found, budget: budget(SETTINGS, stats.listing.afterTokens) }, null, 2)); break; }
    const by = (id) => found.filter((f) => f.issues.includes(id)).length;
    console.log(`rwrapper lint: ${a.leaves.length} skills checked, ${found.length} with something to fix`);
    for (const [id, r] of Object.entries(RULES)) if (by(id)) console.log(`  ${String(by(id)).padStart(5)}  ${r.text}`);
    const show = found.sort((x, y) => y.issues.length - x.issues.length || y.body - x.body).slice(0, flag('all') ? found.length : 15);
    if (show.length) console.log(`
${flag('all') ? 'all' : 'worst ' + show.length}:`);
    for (const f of show) console.log(`  ${f.n.padEnd(40)} ${String(f.body).padStart(6)} tok  ${f.issues.join(', ')}`);
    console.log('');
    printBudget(budget(SETTINGS, stats.listing.afterTokens), config().contextWindow);
    break;
  }
  case 'demo': {
    // see what rwrapper does before installing anything: graph your own library (or the bundled
    // demo skills if you have few) into a temp folder, show the listing before and after and a few
    // routed prompts. nothing in ~/.claude changes
    const { skillRoots } = await import('../lib/scan.mjs');
    let own = 0;
    for (const r of skillRoots(HOME)) { try { own += readdirSync(r.dir).length; } catch {} }
    const mine = own >= 20 && !flag('sample');
    const home = mine ? HOME : join(ROOT, 'examples', 'demo-home');
    const tmp = mkdtempSync(join(tmpdir(), 'rwrapper-demo-'));
    console.log(mine ? `graphing your ${own} installed skills into a temp folder, nothing in ~/.claude changes...` : flag('sample') ? 'running on the 35 bundled demo skills...' : `you have ${own} skills, so this runs on the 35 bundled demo skills...`);
    execFileSync(process.execPath, [fileURLToPath(import.meta.url), 'build', '--home', home, '--out', tmp, '--with-website'], { stdio: 'ignore' });
    const m = JSON.parse(readFileSync(join(tmp, 'manifest.json'), 'utf8'));
    const rt = loadRoute(tmp);
    const k = (x) => (x >= 1000 ? (x / 1000).toFixed(1) + 'k' : String(x));
    console.log(`\n${m.skills} skills → ${m.hubs} hubs. the listing Claude loads every session: ~${k(m.listing.beforeTokens)} → ~${k(m.listing.afterTokens)} tokens\n`);
    const hubs = readdirSync(join(tmp, 'hubs'));
    for (const h of hubs) { const d = readFileSync(join(tmp, 'hubs', h, 'SKILL.md'), 'utf8').match(/^description: "?(.*?)"?$/m)?.[1] || ''; console.log(`  ${h.padEnd(11)} ${d.replace(/^Hub for /, '').slice(0, 110)}`); }
    const prompts = mine ? ['fix the failing test in my auth module', 'make the landing page hero animate on scroll', 'write a SQL migration that adds an index', 'audit this repo for leaked secrets', 'turn these notes into a slide deck']
      : JSON.parse(readFileSync(join(ROOT, 'examples', 'demo-prompts.json'), 'utf8')).slice(0, 5).map((x) => (Array.isArray(x) ? x[0] : x.prompt || x));
    console.log('\nprompts routed the way the hook would:');
    for (const p of prompts) { const r = route(String(p), rt); const h = r.hits[0]; console.log(`  "${String(p).slice(0, 52)}" → ${h ? `${h.n} (${h.h})` : 'nothing strong enough, hook stays quiet'}`); }
    console.log(`\nto use it for real: npx @rehancodes-web/rwrapper install   (backs up settings.json, undo reverses it)`);
    rmSync(tmp, { recursive: true, force: true });
    break;
  }
  case 'report': {
    // numbers only, to paste into a github issue: no skill names, paths or prompts
    need('manifest.json', 'build');
    const m = JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8'));
    const rd = (f) => { try { return JSON.parse(readFileSync(join(OUT, f), 'utf8')); } catch { return null; } };
    const saf = rd('safety.json'), pk = rd('packs.json'), rt = rd('route.json');
    const misc = rt ? rt.docs.filter((d) => d.h === 'rmisc').length : 0;
    const lines = [
      '### rwrapper report', '',
      `- version ${VERSION}, node ${process.versions.node}, ${process.platform}`,
      `- ${m.skills} skills, ${m.hubs} hubs, ${misc} in rmisc, applied: ${existsSync(join(OUT, 'state.json')) ? 'yes' : 'no'}`,
      `- listing ${m.listing.beforeTokens} → ${m.listing.afterTokens} tokens`,
      `- safety: ${saf ? saf.quarantined.length : '?'} held back, ${saf ? saf.trusted.length : 0} trusted`,
      `- packs: ${pk?.decision || 'not asked yet'}${pk && Object.keys(pk.installed || {}).length ? ` (${Object.keys(pk.installed).join(', ')})` : ''}`,
    ];
    if (existsSync(join(OUT, 'learn-consent'))) {
      const days = Number(opt('days', 30)) || 30;
      const r = await learn({ home: HOME, out: OUT, rt: loadRoute(OUT), manifest: m, days, currentMin: config().minScore, minCoverage: config().minCoverage, minDensity: config().minDensity });
      const pct = (a, b) => (b ? Math.round((100 * a) / b) + '%' : 'n/a');
      lines.push(`- last ${days} days: ${r.turns} prompts, ${r.withSkill} used a skill, hook named one on ${r.hook.routed} and Claude used it on ${r.hook.followed} (${pct(r.hook.followed, r.hook.routed)}), ${r.hook.missed} skill uses the hook missed`);
    } else lines.push('- session numbers: run `rwrapper learn` once (it asks first) and this report adds how often the hook was followed');
    lines.push('', 'paste this into https://github.com/rehancodes-web/rwrapper/issues/new?template=report.yml');
    console.log(lines.join('\n'));
    break;
  }
  case 'learn': {
    need('route.json', 'index');
    // past sessions are private. say exactly what gets read and kept, and go ahead only on a yes
    // (--yes, or typed at the prompt). the answer is remembered so later runs don't ask again
    const consent = join(OUT, 'learn-consent');
    if (!existsSync(consent) && !flag('yes')) {
      console.log(`learn reads your past Claude Code sessions in ${join(HOME, '.claude', 'projects')} (the last ${Number(opt('days', 90)) || 90} days),`);
      console.log('on this machine only. it keeps skill names and stemmed words, never your prompts, and sends nothing anywhere.');
      let yes = false;
      if (process.stdin.isTTY) {
        const rl = (await import('node:readline')).createInterface({ input: process.stdin, output: process.stdout });
        yes = /^y(es)?$/i.test((await new Promise((r) => rl.question('go ahead? [y/N] ', r))).trim());
        rl.close();
      } else console.log('run it again with --yes to go ahead');
      if (!yes) break;
    }
    writeFileSync(consent, new Date().toISOString());
    const days = Number(opt('days', 90)) || 90;
    const cfg = config();
    const cur = Number(process.env.RWRAPPER_MIN_SCORE) || cfg.minScore;
    const manifest = existsSync(join(OUT, 'manifest.json')) ? JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8')) : null;
    const r = await learn({ home: HOME, out: OUT, rt: loadRoute(OUT), manifest, days, currentMin: cur, minCoverage: cfg.minCoverage, minDensity: cfg.minDensity });
    if (flag('json')) { console.log(JSON.stringify({ ...r, replay: { current: r.replay.current, suggested: r.replay.suggested, evidence: r.replay.evidence } }, null, 2)); }
    else printLearn(r, cur);
    if (flag('apply')) {
      writeFileSync(join(OUT, 'learned.json'), JSON.stringify({ version: 1, learnedAt: new Date().toISOString(), days, aliases: r.aliases }, null, 2));
      const cf = configPath(OUT);
      const raw = readJSON(cf);
      if (r.replay.suggested.t !== cur) { raw.minScore = r.replay.suggested.t; writeJSON(cf, raw); }
      await build();
      console.log(`\napplied: ${r.aliasCount} aliases written to learned.json${raw.minScore === r.replay.suggested.t ? `, minScore set to ${raw.minScore}` : ', minScore left as is'}, tree rebuilt. undo with: rm ${join(OUT, 'learned.json')}`);
    } else if (r.turns && !flag('json')) console.log('\nnothing written. run `rwrapper learn --apply` to save the aliases and the threshold');
    break;
  }
  case 'tree': tree(positional[0]); break;
  case 'config': {
    const c = config(); delete c.warnings;
    console.log(`${configPath(OUT)}${existsSync(configPath(OUT)) ? '' : ' (not created, defaults in use)'}`);
    console.log(JSON.stringify(c, null, 2));
    break;
  }
  case 'eval': { need('route.json', 'index'); const r = await evaluate({ root: ROOT, out: OUT, quiet: flag('json'), ...(opt('prompts') ? { file: resolve(opt('prompts')) } : {}) }); if (flag('json')) console.log(JSON.stringify(r, null, 2)); break; }
  case 'flow': {
    const [sub = 'status', arg] = positional;
    const dir = opt('dir', process.cwd()), note = opt('note');
    try {
      if (sub === 'start') {
        const { file, flow } = startFlow(ROOT, dir, arg || 'web', { force: flag('force') });
        console.log(`started the ${flow.playbook} playbook, ${flow.stages.length} stages, in ${file}`);
        console.log(flowText(flow, { cmd: 'rwrapper' }));
        break;
      }
      const file = findFlow(dir);
      if (!file) { console.log(`no flow here. start one with: rwrapper flow start ${playbooks(ROOT).map((p) => p.id).join('|')}`); break; }
      const say = (flow, line) => { if (line) console.log(line); const t = flowText(flow, { cmd: 'rwrapper' }); console.log(t || 'every stage is done. for a redesign: rwrapper flow redo 3'); };
      if (sub === 'status') { statusLines(loadFlow(file), file).forEach((l) => console.log(l)); }
      else if (sub === 'done') { const r = markDone(file, arg, note); say(r.flow, `✓ stage ${r.done.n}, ${r.done.name}`); }
      else if (sub === 'skip') { const r = markSkip(file, arg, note); say(r.flow, `– stage ${r.skipped.n}, ${r.skipped.name}, skipped`); }
      else if (sub === 'back') { if (!arg) throw new Error('which stage? rwrapper flow back <n> --note "..."'); const r = sendBack(file, arg, note); say(r.flow, `back to stage ${r.target.n}, ${r.target.name}${r.from ? `, then stage ${r.from.n} runs again` : ''}`); }
      else if (sub === 'redo') { if (!arg) throw new Error('from which stage? rwrapper flow redo <n>'); const r = redo(file, arg, note); say(r.flow, `stage ${r.from.n} and everything after it will run again`); }
      else if (sub === 'stop') { stopFlow(file); console.log(`flow deleted (${file})`); }
      else throw new Error(`unknown flow command "${sub}"`);
    } catch (e) { console.error('rwrapper flow: ' + e.message); process.exitCode = 1; }
    break;
  }
  case 'pack': {
    const P = await import('../lib/packs.mjs');
    const sub = positional[0] || 'list';
    const st = P.loadPacks(OUT);
    if (sub === 'list') {
      for (const g of P.GROUPS) {
        console.log(`\n${g.label} (${g.id}): ${g.n} skills, ${g.mb} MB`);
        for (const id of g.packs) { const p = P.PACKS.find((x) => x.id === id); console.log(`  ${(st.installed[p.id] ? '✓ ' : '  ') + p.id.padEnd(12)} ${String(p.n).padStart(4)} skills  ${p.repo.padEnd(34)} ${p.license.padEnd(12)} ${p.what}`); }
      }
      console.log(`\n${P.PACKS.length} packs, ${P.PACK_SKILLS} skills, about ${P.PACK_MB} MB. fetch with \`rwrapper pack add all\`, a domain (\`pack add code data\`) or single packs (\`pack add excel\`)`);
      if (st.decision === 'no') console.log('you chose to stay with your own skills. pack add still works any time');
      break;
    }
    if (sub === 'no') {
      st.decision = 'no'; P.savePacks(OUT, st);
      console.log('ok, staying with your own skills. rwrapper won\'t ask again (pack add still works any time)');
      if (flag('apply') && !existsSync(join(OUT, 'state.json'))) await syncTree();
      break;
    }
    if (sub === 'add' || sub === 'remove') {
      const { packs: pick, bad } = P.expandPicks(positional.slice(1));
      if (bad.length) { console.error(`unknown pack or domain: ${bad.join(', ')}. see rwrapper pack list`); process.exit(1); }
      if (sub === 'add') console.log(`fetching ${pick.length} pack${pick.length === 1 ? '' : 's'}, about ${pick.reduce((s, p) => s + p.n, 0)} skills and ${Math.max(1, Math.round(pick.reduce((s, p) => s + p.mb, 0)))} MB`);
      if (sub === 'add') {
        if (!P.hasGit()) { console.error('pack add needs git on your PATH, nothing was changed'); process.exit(1); }
        let total = 0;
        for (const p of pick) {
          process.stdout.write(`  fetching ${p.repo} ... `);
          const r = P.addPack(p, { home: HOME, out: OUT, latest: flag('latest') });
          if (r.error) { console.log('failed'); console.log('    ' + r.error); continue; }
          const s = P.loadPacks(OUT);
          s.installed[p.id] = { repo: r.repo, commit: r.commit, added: [...new Set([...(s.installed[p.id]?.added || []), ...r.added])] };
          s.decision = 'yes';
          P.savePacks(OUT, s);
          total += r.added.length;
          console.log(`${r.added.length} skill${r.added.length === 1 ? "" : "s"} at ${r.commit.slice(0, 12)}${r.pinned ? '' : ' (latest, not the scanned pin)'}${r.skipped.length ? `, ${r.skipped.length} skipped (a skill with that name is already yours)` : ''}`);
        }
        console.log(`added ${total} skills. each folder keeps its license and a ${'.rwrapper-pack.json'} saying where it came from`);
      } else {
        let total = 0;
        for (const p of pick) total += P.removePack(p.id, { home: HOME, out: OUT }).removed.length;
        console.log(`removed ${total} pack skills (only folders rwrapper added)`);
      }
      // graph the new library; if the tree is applied (or --apply), sync it so new skills get sorted too
      if (existsSync(join(OUT, 'state.json')) || flag('apply')) await syncTree();
      else { const { stats } = await build(); printStats(stats); }
      if (sub === 'add') explainQuarantine(new Set(pick.flatMap((p) => P.loadPacks(OUT).installed[p.id]?.added || [])));
      break;
    }
    console.error('usage: rwrapper pack [list|add [all|<domain>|<pack> ...]|remove [id ...]|no] [--apply]'); process.exit(1);
  }
  case 'graphify': {
    if (positional[0] === 'off') {
      const cf = configPath(OUT); const raw = readJSON(cf); raw.graphify = false; mkdirSync(OUT, { recursive: true }); writeJSON(cf, raw);
      const { uninstallGraphify } = await import('../lib/graphify.mjs');
      console.log(uninstallGraphify(OUT) || 'graphify was not installed by rwrapper, so it stays. the session note is off');
      console.log('graphify is off: no install, no session note. turn it back on with rwrapper graphify on');
      break;
    }
    if (positional[0] === 'on') { const cf = configPath(OUT); const raw = readJSON(cf); raw.graphify = true; mkdirSync(OUT, { recursive: true }); writeJSON(cf, raw); const { acceptGraphify } = await import('../lib/graphify.mjs'); acceptGraphify(OUT); }
    // install graphify if it isn't there and add its Claude skill
    if (resolve(HOME) !== resolve(homedir())) { console.log('skipping graphify: it installs into your real home, not --home'); break; }
    const { installGraphify } = await import('../lib/graphify.mjs');
    console.log(installGraphify(OUT, HOME));
    break;
  }
  case 'firstrun': {
    // run in the background by the session-start hook the first time the plugin is there with no
    // build yet (installed with /plugin, not npx): build the tree, no settings change
    writeDefaultConfig(OUT);
    argv.push('--with-website'); // same as install
    await build();
    break;
  }
  case 'help': console.log(HELP); break;
  default: console.error(`rwrapper: unknown command "${cmd}"\n`); console.log(HELP); process.exitCode = 1;
}
