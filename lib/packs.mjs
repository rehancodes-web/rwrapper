// Public skill packs a small library can pull in. rwrapper ships only this list: the skills come
// from each pack's own GitHub repo, with its license, when the user says yes. This file and the
// `pack add` command are the only place rwrapper touches the network, and only through `git`.
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, lstatSync, cpSync, rmSync, copyFileSync } from 'node:fs';
import { join, basename, dirname, relative } from 'node:path';
import { spawnSync } from 'node:child_process';

// path: where that repo keeps the skills meant for Claude (checked by hand, other folders hold
// translations, other editors' copies or test fixtures). '' means the repo root is one skill.
export const PACKS = [
  { id: 'ecc', repo: 'affaan-m/ECC', path: 'skills', license: 'MIT', what: 'everything claude code: engineering, testing, devops, agents' },
  { id: 'gstack', repo: 'garrytan/gstack', path: 'skills', license: 'MIT', what: 'product, shipping and founder workflows' },
  { id: 'marketing', repo: 'coreyhaines31/marketingskills', path: 'skills', license: 'MIT', what: 'marketing, SEO, copy, ads and growth' },
  { id: 'bmad', repo: 'bmad-code-org/BMAD-METHOD', path: 'skills', license: 'see repo', what: 'agile planning and agent roles' },
  { id: 'openmontage', repo: 'OpenMontageInc/OpenMontage', path: '.claude/skills', license: 'AGPL-3.0', what: 'video production and editing' },
  { id: 'caveman', repo: 'JuliusBrussee/caveman', path: 'skills', license: 'Apache-2.0', what: 'shorter output, fewer tokens' },
  { id: 'anthropic', repo: 'anthropics/skills', path: 'skills', license: 'see repo', what: 'documents, PDFs, slides, spreadsheets, art' },
  { id: 'threejs', repo: 'CloudAI-X/threejs-skills', path: 'skills', license: 'MIT', what: 'three.js and WebGL' },
  { id: 'hyperframes', repo: 'heygen-com/hyperframes', path: 'skills', license: 'Apache-2.0', what: 'HTML video and motion graphics' },
  { id: 'vercel', repo: 'vercel-labs/agent-skills', path: 'skills', license: 'see repo', what: 'React, Next.js and web design guidelines' },
  { id: 'gsap', repo: 'greensock/gsap-skills', path: 'skills', license: 'MIT', what: 'GSAP animation' },
  { id: 'ponytail', repo: 'DietrichGebert/ponytail', path: 'skills', license: 'MIT', what: 'token and cost tracking' },
  { id: 'archify', repo: 'tt-a1i/archify', path: '.agents/skills', license: 'Apache-2.0', what: 'architecture diagrams' },
  { id: 'impeccable', repo: 'pbakaus/impeccable', path: '.claude/skills', license: 'Apache-2.0', what: 'frontend design review and polish' },
  { id: 'career-ops', repo: 'career-ops-hq/career-ops', path: '.claude/skills', license: 'MIT', what: 'job search and applications' },
  { id: 'humanizer', repo: 'blader/humanizer', path: '', license: 'MIT', what: 'make writing sound less like AI' },
];

const MARK = '.rwrapper-pack.json';
const SKIP = /^(node_modules|\.git|tests?|fixtures?|examples?|templates?)$/;

export const packsFile = (out) => join(out, 'packs.json');
export function loadPacks(out) {
  try { return JSON.parse(readFileSync(packsFile(out), 'utf8')); } catch { return { decision: null, installed: {}, offered: 0 }; }
}
export function savePacks(out, s) { mkdirSync(out, { recursive: true }); writeFileSync(packsFile(out), JSON.stringify(s, null, 2)); }

// skill folders under a pack path: every folder holding a SKILL.md, not nested inside another skill
export function findSkills(root) {
  const found = [];
  const walk = (dir, depth) => {
    if (existsSync(join(dir, 'SKILL.md'))) { found.push(dir); return; }
    if (depth > 4) return;
    let ents = [];
    try { ents = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) if (e.isDirectory() && !e.isSymbolicLink() && !SKIP.test(e.name)) walk(join(dir, e.name), depth + 1);
  };
  walk(root, 0);
  return found;
}

function git(args, cwd) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true, timeout: 300000 });
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || r.error?.message || '').trim() };
}

export function hasGit() { return git(['--version']).ok; }

// clone (or refresh) one pack and copy its skills into <home>/.claude/skills. existing folders are
// never overwritten: a clash gets the pack id as a prefix, and if that is taken too it is skipped
export function addPack(pack, { home, out, log = console.log }) {
  const cache = join(out, 'pack-cache', pack.repo.replace('/', '__'));
  mkdirSync(dirname(cache), { recursive: true });
  const url = `https://github.com/${pack.repo}.git`;
  const r = existsSync(join(cache, '.git'))
    ? git(['pull', '--ff-only', '--depth', '1'], cache)
    : git(['clone', '--depth', '1', '--quiet', url, cache]);
  if (!r.ok) return { pack: pack.id, error: `git could not fetch ${url}: ${r.err.split('\n').pop()}` };
  const commit = git(['rev-parse', 'HEAD'], cache).out;
  const src = pack.path ? join(cache, pack.path) : cache;
  const skills = pack.path ? findSkills(src) : (existsSync(join(src, 'SKILL.md')) ? [src] : []);
  const dest = join(home, '.claude', 'skills');
  mkdirSync(dest, { recursive: true });
  const license = ['LICENSE', 'LICENSE.md', 'LICENSE.txt'].map((f) => join(cache, f)).find((f) => existsSync(f));
  const added = [], skipped = [];
  for (const dir of skills) {
    const name = dir === cache ? pack.repo.split('/')[1] : basename(dir);
    const target = [name, `${pack.id}-${name}`].map((n) => join(dest, n)).find((t) => !existsSync(t) || isOurs(t, pack.id));
    if (!target) { skipped.push(name); continue; }
    if (existsSync(target)) rmSync(target, { recursive: true, force: true });
    // no symlinks: a link could point anywhere on the machine
    cpSync(dir, target, { recursive: true, filter: (s) => basename(s) !== '.git' && !lstatSync(s).isSymbolicLink() });
    if (license && !existsSync(join(target, basename(license)))) copyFileSync(license, join(target, basename(license)));
    writeFileSync(join(target, MARK), JSON.stringify({ pack: pack.id, repo: pack.repo, commit, from: relative(cache, dir).replace(/\\/g, '/') || '.' }, null, 2));
    added.push(basename(target));
  }
  if (!added.length && !skipped.length) log(`  ${pack.id}: no skills found under ${pack.path || 'the repo root'}`);
  return { pack: pack.id, repo: pack.repo, commit, added, skipped };
}

function isOurs(dir, id) {
  try { return JSON.parse(readFileSync(join(dir, MARK), 'utf8')).pack === id; } catch { return false; }
}

// take out exactly the folders a pack added, and only if they still carry our marker
export function removePack(id, { home, out }) {
  const s = loadPacks(out);
  const rec = s.installed[id];
  if (!rec) return { pack: id, removed: [] };
  const removed = [];
  for (const n of rec.added) {
    const t = join(home, '.claude', 'skills', n);
    if (isOurs(t, id)) { rmSync(t, { recursive: true, force: true }); removed.push(n); }
  }
  delete s.installed[id];
  savePacks(out, s);
  return { pack: id, removed };
}

// what to say when a library is small. returned as text so the CLI can print it and the session
// hook can hand it to Claude, who asks the user in their own words
export function offerText({ skills, hubs, cmd }) {
  const n = `${skills} skill${skills === 1 ? '' : 's'}`;
  return [
    `[rwrapper] One question for the user before you start, asked once and kept short.`,
    `rwrapper has graphed their ${n} into ${hubs} hub${hubs === 1 ? '' : 's'}. A library that size mostly fits in Claude's listing already, so rwrapper has little to sort.`,
    `It can also fetch ${PACKS.length} free, open source skill packs (about 630 skills: ECC, gstack, marketingskills, BMAD, Anthropic's own skills and more) from their GitHub repos, safety-scan them and graph everything together. Claude's always-on listing stays at a dozen or so hubs either way.`,
    `Let them pick, then run it with \`${cmd} <command>\`:`,
    `  1. get the packs and graph everything: pack add`,
    `  2. keep working with just their ${n}: pack no`,
    `  (pack list shows what's in each pack, pack add <id> fetches single ones)`,
    `Download nothing until they pick 1. If they skip the question, drop it and help with their task.`,
  ].join('\n');
}
