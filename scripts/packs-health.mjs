// fetch every pack into a temp home and fail if one comes back empty, far smaller than the count
// lib/packs.mjs promises, or gives a different commit than the pin. run weekly in CI so a repo that
// moves or rewrites its history shows up fast.
//   --latest   check each repo's head instead of the pin, and show what the safety scan says about it
//   --bump     with --latest: write the new heads into lib/packs.mjs as the pins (review the scan first)
import { mkdtempSync, rmSync, readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKS, addPack, hasGit } from '../lib/packs.mjs';
import { scanSkills, isQuarantined } from '../lib/safety.mjs';

if (!hasGit()) { console.error('needs git'); process.exit(1); }
const args = process.argv.slice(2);
const latest = args.includes('--latest'), bump = args.includes('--bump');
const only = args.filter((a) => !a.startsWith('--'));
let bad = 0;
const moved = {};
for (const p of PACKS.filter((x) => !only.length || only.includes(x.id))) {
  const home = mkdtempSync(join(tmpdir(), 'rw-pack-'));
  try {
    const r = addPack(p, { home, out: join(home, '.claude', 'rwrapper'), log: () => {}, latest });
    const got = r.error ? 0 : r.added.length;
    const ok = !r.error && got >= Math.max(1, Math.floor(p.n * 0.5));
    if (!ok) bad++;
    let note = r.error ? '  ' + r.error : '';
    if (!r.error && latest && r.commit !== p.commit) {
      const dir = join(home, '.claude', 'skills');
      const recs = readdirSync(dir).filter((n) => existsSync(join(dir, n, 'SKILL.md'))).map((n) => ({ name: n, file: join(dir, n, 'SKILL.md') }));
      const scan = scanSkills(recs, null);
      const q = Object.keys(scan).filter((n) => isQuarantined(scan[n], [], n));
      note = `  moved ${p.commit.slice(0, 7)} -> ${r.commit.slice(0, 7)}, ${q.length} quarantined${q.length ? ': ' + q.slice(0, 5).join(', ') : ''}`;
      if (ok) moved[p.repo] = r.commit;
    }
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${p.id.padEnd(12)} ${String(got).padStart(4)} of ~${p.n}${note}`);
  } finally { rmSync(home, { recursive: true, force: true }); }
}
if (bump && Object.keys(moved).length) {
  const f = join(dirname(fileURLToPath(import.meta.url)), '..', 'lib', 'packs.mjs');
  let s = readFileSync(f, 'utf8');
  for (const [repo, c] of Object.entries(moved)) s = s.replace(new RegExp(`(repo: '${repo}', commit: ')[0-9a-f]{40}'`), `$1${c}'`);
  writeFileSync(f, s);
  console.log(`\nmoved ${Object.keys(moved).length} pin(s) in lib/packs.mjs. read the quarantine lines above before committing`);
}
if (bad) { console.error(`\n${bad} pack(s) broken or much smaller than listed: fix path, n or commit in lib/packs.mjs`); process.exit(1); }
