// Points the marketplace entry at the commit a release tag names, so `claude plugin install` and
// `claude plugin update` only ever get a tagged release that passed CI, never whatever is on main.
// a commit can't hold its own hash, so this runs right after tagging and goes in as its own commit:
//   git tag v0.12.0 && git push origin v0.12.0
//   node scripts/pin-marketplace.mjs v0.12.0 && git commit -am "pin marketplace to v0.12.0" && git push
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const tag = process.argv[2];
if (!/^v\d+\.\d+\.\d+$/.test(tag || '')) { console.error('usage: node scripts/pin-marketplace.mjs v1.2.3'); process.exit(1); }
const r = spawnSync('git', ['rev-list', '-n', '1', tag], { cwd: ROOT, encoding: 'utf8' });
const sha = (r.stdout || '').trim();
if (r.status || !/^[0-9a-f]{40}$/.test(sha)) { console.error(`no tag ${tag} here. fetch tags first: git fetch --tags`); process.exit(1); }
const f = join(ROOT, '.claude-plugin', 'marketplace.json');
const m = JSON.parse(readFileSync(f, 'utf8'));
const p = m.plugins.find((x) => x.name === 'rwrapper');
p.source = { source: 'url', url: 'https://github.com/rehancodes-web/rwrapper.git', ref: tag, sha };
writeFileSync(f, JSON.stringify(m, null, 2) + '\n');
console.log(`marketplace now installs ${tag} (${sha.slice(0, 12)})`);
