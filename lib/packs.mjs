// Public skill packs a small library can pull in. rwrapper ships only this list: the skills come
// from each pack's own GitHub repo, with its license, when the user says yes. This file and the
// `pack add` command are the only place rwrapper touches the network, and only through `git`.
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, lstatSync, cpSync, rmSync, copyFileSync } from 'node:fs';
import { join, basename, dirname, relative } from 'node:path';
import { spawnSync } from 'node:child_process';

// path: where that repo keeps the skills meant for Claude (checked by hand, other folders hold
// translations, other editors' copies or test fixtures). '' means the repo root is one skill, and a
// list means several folders, and '.' means skill folders sit at the repo root. grouped by what they cover, so every common kind of work has skills
export const PACKS = [
  { id: 'ecc', group: 'code', n: 328, mb: 5.9, repo: 'affaan-m/ECC', path: 'skills', license: 'MIT', what: 'everything claude code: engineering, testing, devops, agents' },
  { id: 'gstack', group: 'business', n: 72, mb: 10.3, repo: 'garrytan/gstack', path: '.', license: 'MIT', what: 'product, shipping and founder workflows' },
  { id: 'marketing', group: 'business', n: 53, mb: 4.9, repo: 'coreyhaines31/marketingskills', path: 'skills', license: 'MIT', what: 'marketing, SEO, copy, ads and growth' },
  { id: 'bmad', group: 'business', n: 31, mb: 3.7, repo: 'bmad-code-org/BMAD-METHOD', path: 'skills', license: 'see repo', what: 'agile planning and agent roles' },
  { id: 'openmontage', group: 'media', n: 49, mb: 4.4, repo: 'OpenMontageInc/OpenMontage', path: '.claude/skills', license: 'AGPL-3.0', what: 'video production and editing' },
  { id: 'caveman', group: 'tokens', n: 22, mb: 0.5, repo: 'JuliusBrussee/caveman', path: 'skills', license: 'Apache-2.0', what: 'shorter output, fewer tokens' },
  { id: 'anthropic', group: 'docs', n: 19, mb: 12.8, repo: 'anthropics/skills', path: 'skills', license: 'see repo', what: 'documents, PDFs, slides, spreadsheets, art' },
  { id: 'threejs', group: 'web', n: 13, mb: 0.3, repo: 'CloudAI-X/threejs-skills', path: 'skills', license: 'MIT', what: 'three.js and WebGL' },
  { id: 'hyperframes', group: 'media', n: 9, mb: 4.1, repo: 'heygen-com/hyperframes', path: 'skills', license: 'Apache-2.0', what: 'HTML video and motion graphics' },
  { id: 'vercel', group: 'web', n: 9, mb: 1.5, repo: 'vercel-labs/agent-skills', path: 'skills', license: 'see repo', what: 'React, Next.js and web design guidelines' },
  { id: 'gsap', group: 'web', n: 8, mb: 0.1, repo: 'greensock/gsap-skills', path: 'skills', license: 'MIT', what: 'GSAP animation' },
  { id: 'ponytail', group: 'tokens', n: 6, mb: 0.1, repo: 'DietrichGebert/ponytail', path: 'skills', license: 'MIT', what: 'token and cost tracking' },
  { id: 'archify', group: 'docs', n: 4, mb: 0.1, repo: 'tt-a1i/archify', path: '.agents/skills', license: 'Apache-2.0', what: 'architecture diagrams' },
  { id: 'impeccable', group: 'web', n: 1, mb: 2.3, repo: 'pbakaus/impeccable', path: '.claude/skills', license: 'Apache-2.0', what: 'frontend design review and polish' },
  { id: 'career-ops', group: 'business', n: 1, mb: 0.1, repo: 'career-ops-hq/career-ops', path: '.agents/skills', license: 'MIT', what: 'job search and applications' },
  { id: 'humanizer', group: 'docs', n: 1, mb: 0.1, repo: 'blader/humanizer', path: '', license: 'MIT', what: 'make writing sound less like AI' },
  // coding and engineering
  { id: 'superpowers', group: 'code', n: 15, mb: 0.5, repo: 'obra/superpowers', path: 'skills', license: 'MIT', what: 'TDD, systematic debugging, planning and code review workflows' },
  { id: 'wshobson', group: 'code', n: 185, mb: 3.7, repo: 'wshobson/agents', path: 'plugins', license: 'MIT', what: 'Python (async, packaging, testing, typing), SQL and Postgres design, Kubernetes, Terraform, PPTX decks, design systems' },
  { id: 'engineering', group: 'code', n: 147, mb: 12.4, repo: 'alirezarezvani/claude-skills', path: ['engineering/skills', 'engineering-team', 'product-team/skills', 'project-management/skills', 'ra-qm-team/skills'], license: 'MIT', what: 'senior engineering roles, architecture, QA, product, PM and regulatory/QMS' },
  // data, databases and spreadsheets
  { id: 'scientific', group: 'data', n: 177, mb: 22.1, repo: 'K-Dense-AI/scientific-agent-skills', path: 'skills', license: 'MIT', what: 'scientific Python: pandas, polars, scikit-learn, bio and chem libraries, data analysis' },
  { id: 'supabase', group: 'data', n: 2, mb: 0.1, repo: 'supabase/agent-skills', path: 'skills', license: 'MIT', what: 'Supabase and Postgres best practices' },
  { id: 'neon', group: 'data', n: 7, mb: 0.6, repo: 'neondatabase/agent-skills', path: 'skills', license: 'Apache-2.0', what: 'Neon serverless Postgres' },
  { id: 'excel', group: 'data', n: 12, mb: 0.1, repo: 'andreworia/claude-excel-skills', path: 'skills', license: 'MIT', what: 'Excel financial models, formulas, scenarios and audits' },
  // security
  { id: 'cyber', group: 'security', n: 818, mb: 31.6, repo: 'mukul975/Anthropic-Cybersecurity-Skills', path: 'skills', license: 'Apache-2.0', what: 'offensive and defensive security: pentest, red team, DFIR, malware, cloud and AD security, compliance' },
  { id: 'trailofbits', group: 'security', n: 97, mb: 7.5, repo: 'trailofbits/skills', path: 'plugins', license: 'CC-BY-SA-4.0', what: 'security auditing, static analysis, smart contract and supply chain review' },
];

const MARK = '.rwrapper-pack.json';
const SKIP = /^(node_modules|\.git|tests?|fixtures?|examples?|templates?|evals?|vendor)$|^\./; // dot folders hold other editors' copies

export const packsFile = (out) => join(out, 'packs.json');
export function loadPacks(out) {
  try { return JSON.parse(readFileSync(packsFile(out), 'utf8')); } catch { return { decision: null, installed: {}, offered: 0 }; }
}
export function savePacks(out, s) { mkdirSync(out, { recursive: true }); writeFileSync(packsFile(out), JSON.stringify(s, null, 2)); }

// a symlinked SKILL.md is skipped: on Linux it is a link (never copied), and on Windows without
// symlink support git writes it as a tiny file holding only the link's path, which is not a skill
function realSkill(f) {
  try {
    const st = lstatSync(f);
    if (st.isSymbolicLink() || !st.isFile()) return false;
    if (st.size > 300) return true;
    return !/^[\w./\\-]+$/.test(readFileSync(f, 'utf8').trim());
  } catch { return false; }
}

// skill folders under a pack path: every folder holding a real SKILL.md, not nested inside another skill
export function findSkills(root) {
  const found = [];
  const walk = (dir, depth) => {
    if (realSkill(join(dir, 'SKILL.md'))) { found.push(dir); return; }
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
  const paths = [].concat(pack.path).filter(Boolean);
  // only the skill folders and the top-level files (LICENSE) are downloaded, not the whole repo
  let r;
  if (existsSync(join(cache, '.git'))) r = git(['pull', '--ff-only', '--depth', '1'], cache);
  else {
    r = git(['clone', '--depth', '1', '--quiet', ...(paths.length && !paths.includes('.') ? ['--filter=blob:none', '--sparse'] : []), url, cache]);
    if (r.ok && paths.length && !paths.includes('.')) r = git(['sparse-checkout', 'set', ...paths], cache);
  }
  if (!r.ok) return { pack: pack.id, error: `git could not fetch ${url}: ${r.err.split('\n').pop()}` };
  const commit = git(['rev-parse', 'HEAD'], cache).out;
  // '.' searches each top-level folder: the repo root's own SKILL.md, if any, is the pack's index
  const rootDirs = () => readdirSync(cache, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.isSymbolicLink() && !SKIP.test(e.name)).map((e) => join(cache, e.name));
  const skills = paths.length
    ? paths.flatMap((pp) => (pp === '.' ? rootDirs().flatMap((d) => findSkills(d)) : findSkills(join(cache, pp))))
    : (existsSync(join(cache, 'SKILL.md')) ? [cache] : []);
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

// roughly how many skills the packs add, counted on a fresh install (update after re-counting)
export const PACK_SKILLS = PACKS.reduce((s, p) => s + p.n, 0);
export const PACK_MB = Math.round(PACKS.reduce((s, p) => s + p.mb, 0));

// the question asks by domain, not by pack. n and mb were measured on a full download
export const GROUPS = [
  { id: 'code', label: 'Coding', what: 'Python, TypeScript, Go, Rust, Java, testing, TDD, debugging, code review, refactoring' },
  { id: 'security', label: 'Security', what: 'pentest, red team, bug bounty, DFIR, malware, cloud and AD security, smart contract and supply chain audits' },
  { id: 'data', label: 'Data and databases', what: 'Postgres, Supabase, Neon, SQL, Excel financial models, pandas, polars, scikit-learn, science' },
  { id: 'web', label: 'Web and UI design', what: 'React, Next.js, design review, three.js, GSAP animation' },
  { id: 'docs', label: 'Documents', what: 'PDF, Word, PowerPoint, spreadsheets, architecture diagrams, writing' },
  { id: 'business', label: 'Product and marketing', what: 'shipping workflows, agile planning, marketing, SEO, ads, job search' },
  { id: 'media', label: 'Video and motion', what: 'video production, HTML video, motion graphics' },
  { id: 'tokens', label: 'Token savers', what: 'shorter output and cost tracking' },
].map((g) => {
  const ps = PACKS.filter((p) => p.group === g.id);
  return { ...g, packs: ps.map((p) => p.id), n: ps.reduce((s, p) => s + p.n, 0), mb: Math.round(ps.reduce((s, p) => s + p.mb, 0)) };
});
// which domains fit the project the user is in, from its files only (names and a few manifests,
// nothing is run). [] when the folder isn't a project or nothing matches
export function recommendDomains(cwd) {
  if (!cwd) return [];
  let names = [];
  try { names = readdirSync(cwd); } catch { return []; }
  const has = (re) => names.some((n) => re.test(n));
  const read = (f) => { try { return readFileSync(join(cwd, f), 'utf8').slice(0, 200000).toLowerCase(); } catch { return ''; } };
  const deps = read('package.json') + read('requirements.txt') + read('pyproject.toml') + read('Pipfile');
  const out = new Set();
  if (has(/^(package\.json|pyproject\.toml|requirements\.txt|setup\.py|go\.mod|cargo\.toml|pom\.xml|build\.gradle(\.kts)?|gemfile|composer\.json|.*\.(csproj|sln))$/i)) out.add('code');
  if (has(/^(dockerfile|docker-compose\.ya?ml|compose\.ya?ml|.*\.tf|helm|k8s|kubernetes)$/i)) out.add('code');
  if (/"(react|next|vue|svelte|astro|nuxt|@angular\/core|tailwindcss|three|gsap|vite)"/.test(deps) || has(/^(index\.html|next\.config\.\w+|vite\.config\.\w+|astro\.config\.\w+|tailwind\.config\.\w+)$/i)) out.add('web');
  if (/\b(pandas|polars|numpy|scikit-learn|sklearn|torch|tensorflow|sqlalchemy|psycopg|prisma|drizzle|pg|mysql2|mongoose|duckdb)\b/.test(deps) || /@(supabase|prisma|neondatabase)\//.test(deps) || has(/^(supabase|prisma|migrations|.*\.(sql|ipynb|csv|xlsx|parquet))$/i)) out.add('data');
  if (has(/^(\.semgrep\.ya?ml|codeql|\.snyk|threat-model\.md)$/i) || /\b(semgrep|bandit|zaproxy|nuclei)\b/.test(deps)) out.add('security');
  if (has(/\.(docx|pptx|pdf|tex)$/i)) out.add('docs');
  if (/"(remotion|@remotion\/[\w-]+|fluent-ffmpeg|hyperframes)"/.test(deps) || has(/\.(mp4|mov|blend)$/i)) out.add('media');
  return GROUPS.filter((g) => out.has(g.id)).map((g) => g.id);
}

// pack ids from what the user typed: pack ids, group ids or all
export function expandPicks(words) {
  if (!words.length || words.includes('all')) return { packs: PACKS, bad: [] };
  const ids = new Set(), bad = [];
  for (const w of words) {
    const g = GROUPS.find((x) => x.id === w);
    if (g) g.packs.forEach((id) => ids.add(id));
    else if (PACKS.some((p) => p.id === w)) ids.add(w);
    else bad.push(w);
  }
  return { packs: PACKS.filter((p) => ids.has(p.id)), bad };
}


// the one question Claude asks: get every pack and graph it all, or stay with what's installed.
// returned as text so the CLI can print it and the session hook can hand it to Claude
export function offerText({ skills, hubs, cmd, apply = false, graphify = false, recommend = [] }) {
  const n = `${skills} skill${skills === 1 ? '' : 's'}`;
  const tail = apply ? ' --apply' : '';
  const k = (x) => (x >= 1000 ? (x / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(x));
  return [
    `[rwrapper] One question for the user before you start, asked once and kept short.`,
    hubs ? `rwrapper has graphed their ${n} into ${hubs} hub${hubs === 1 ? '' : 's'}.` : `They have ${n} installed.`,
    graphify ? `Also tell them in one line: rwrapper is installing graphify (Apache-2.0, a Python tool that turns code into a graph Claude queries instead of reading whole files) in the background, and \`${cmd} graphify off\` removes it.` : '',
    `rwrapper can also fetch free, open source skill packs from their own GitHub repos, safety-scan them and sort them into the same hubs, so Claude's always-on listing stays at about a dozen hubs however many they add. By domain:`,
    ...GROUPS.map((g) => `  ${g.label} (${g.id}): ${k(g.n)} skills, ${g.mb} MB. ${g.what}`),
    skills < 300 ? `With ${n}, the listing is already small, so most of the token saving comes from graphify: on rwrapper's own code, 6 questions took about 12.6k tokens through \`graphify query\` against 52.7k for reading the 2 files each answer points to. Packs add skills without growing the listing past about a dozen hubs.` : '',
    ...(recommend.length ? (() => { const rs = GROUPS.filter((g) => recommend.includes(g.id)); return [`From the files in the project they're in, these domains fit: ${rs.map((g) => g.label).join(', ')} (${k(rs.reduce((s, g) => s + g.n, 0))} skills, ${rs.reduce((s, g) => s + g.mb, 0)} MB).`]; })() : []),
    `Ask with your question tool if you have one, so they can click, ${recommend.length ? 'four' : 'three'} answers, in this order, with the first one marked (Recommended):`,
    `  "All skills (Recommended)" (${k(PACK_SKILLS)} skills, about ${PACK_MB} MB, a few minutes, the listing stays at about a dozen hubs either way): run \`${cmd} pack add all${tail}\``,
    ...(recommend.length ? [`  "Just what fits this project" (${GROUPS.filter((g) => recommend.includes(g.id)).map((g) => g.label).join(' + ')}): run \`${cmd} pack add ${recommend.join(' ')}${tail}\``] : []),
    `  "Pick domains": then ask a second, multi-select question with the domains above (split it into two questions if your tool allows only 4 options each) and run \`${cmd} pack add <domain ids>${tail}\`, for example \`pack add code data${tail}\``,
    `  "Just my ${n}" (download nothing): run \`${cmd} pack no${tail}\``,
    apply ? `Every answer also hides the sorted skills behind their hubs in settings.json (backed up, \`${cmd} undo\` reverses it). Tell them to start a new session afterwards.` : '',
    `Download nothing unless they pick an answer that downloads. If they skip the question, drop it and help with their task.`,
  ].filter(Boolean).join('\n');
}
