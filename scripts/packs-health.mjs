// fetch every pack into a temp home and fail if one comes back empty or far smaller than the
// count lib/packs.mjs promises. run weekly in CI so a repo that moves its skills shows up fast
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PACKS, addPack, hasGit } from '../lib/packs.mjs';

if (!hasGit()) { console.error('needs git'); process.exit(1); }
const only = process.argv.slice(2);
let bad = 0;
for (const p of PACKS.filter((x) => !only.length || only.includes(x.id))) {
  const home = mkdtempSync(join(tmpdir(), 'rw-pack-'));
  try {
    const r = addPack(p, { home, out: join(home, '.claude', 'rwrapper'), log: () => {} });
    const got = r.error ? 0 : r.added.length;
    const ok = !r.error && got >= Math.max(1, Math.floor(p.n * 0.5));
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${p.id.padEnd(12)} ${String(got).padStart(4)} of ~${p.n}${r.error ? '  ' + r.error : ''}`);
  } finally { rmSync(home, { recursive: true, force: true }); }
}
if (bad) { console.error(`\n${bad} pack(s) broken or much smaller than listed: fix path or n in lib/packs.mjs`); process.exit(1); }
