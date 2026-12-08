import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter } from '../lib/frontmatter.mjs';
import { signature, similarity } from '../lib/minhash.mjs';
import { tokenize } from '../lib/text.mjs';

const RW = join(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'rw.mjs');

function fixtureHome() {
  const home = mkdtempSync(join(tmpdir(), 'rw-'));
  const skill = (name, desc, body, extra = '') => {
    mkdirSync(join(home, '.claude', 'skills', name), { recursive: true });
    writeFileSync(join(home, '.claude', 'skills', name, 'SKILL.md'), `---\nname: ${name}\ndescription: ${desc}\n${extra}---\n\n${body}\n`);
  };
  const seo = 'Audit sitemap robots canonical tags structured data schema and indexing so pages rank in search results. '.repeat(8);
  skill('seo-audit', 'Audit a site for SEO: sitemap, indexing, canonical tags.', seo);
  skill('ecc-seo-audit-2', 'Audit a site for SEO: sitemap, indexing, canonical tags.', seo);
  skill('gsap-scroll', 'Scroll-triggered animation with GSAP ScrollTrigger.', 'Pin, scrub and reveal sections on scroll with easing. '.repeat(10));
  skill('docker-patterns', 'Dockerfile and compose patterns for deploying services.', 'Multi-stage builds, healthchecks, compose. '.repeat(10));
  skill('forked', 'Runs in a forked context for code review.', 'Review the diff carefully. '.repeat(10), 'context: fork\n');
  skill('manual-only', 'Only the user runs this.', 'Nothing here.', 'disable-model-invocation: true\n');
  mkdirSync(join(home, '.claude'), { recursive: true });
  writeFileSync(join(home, '.claude', 'settings.json'), JSON.stringify({ theme: 'dark', skillOverrides: { 'gsap-scroll': 'name-only' } }));
  return home;
}

const rw = (home, ...args) => execFileSync(process.execPath, [RW, ...args, '--home', home, '--out', join(home, '.claude', 'rwrapper')], { encoding: 'utf8' });

test('frontmatter: folded blocks, lists and quotes', () => {
  const { data, body } = parseFrontmatter('---\nname: x\ndescription: >\n  one\n  two\nallowed-tools:\n  - Read\n  - Bash\nq: "hi"\n---\nbody');
  assert.equal(data.description, 'one two');
  assert.deepEqual(data['allowed-tools'], ['Read', 'Bash']);
  assert.equal(data.q, 'hi');
  assert.equal(body, 'body');
});

test('minhash: near-identical text is similar, unrelated text is not', () => {
  const a = tokenize('the quick brown fox jumps over the lazy dog near the river bank today '.repeat(3));
  const b = tokenize('the quick brown fox jumps over the lazy dog near the river bank tonight '.repeat(3));
  const c = tokenize('postgres migrations add a column without downtime using expand and contract');
  assert.ok(similarity(signature(a), signature(b)) > 0.5);
  assert.ok(similarity(signature(a), signature(c)) < 0.2);
});

test('build: dedupes, places, pins and proposes overrides', () => {
  const home = fixtureHome();
  rw(home, 'build');
  const out = join(home, '.claude', 'rwrapper');
  const m = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
  assert.equal(m.skills, 6);
  assert.equal(m.exactDuplicates, 1);
  assert.ok(m.pins.includes('forked'), 'context: fork skills stay listed');
  const p = JSON.parse(readFileSync(join(out, 'settings.proposed.json'), 'utf8'));
  assert.equal(p.skillOverrides['seo-audit'], 'user-invocable-only');
  assert.equal(p.skillOverrides['manual-only'], undefined, 'disable-model-invocation skills are left alone');
  assert.equal(p.skillOverrides.forked, undefined);
  const route = rw(home, 'route', 'audit the sitemap and canonical tags');
  assert.match(route.split('\n')[0], /seo-audit/);
});

test('apply then undo restores settings exactly', () => {
  const home = fixtureHome();
  const settings = join(home, '.claude', 'settings.json');
  const before = readFileSync(settings, 'utf8');
  rw(home, 'apply');
  const s = JSON.parse(readFileSync(settings, 'utf8'));
  assert.equal(s.skillOverrides['docker-patterns'], 'user-invocable-only');
  assert.equal(s.skillOverrides['gsap-scroll'], 'user-invocable-only');
  assert.ok(s.permissions.allow.includes('Read(~/.claude/skills/**)'));
  assert.ok(existsSync(join(home, '.claude', 'skills', 'rwebsite', 'SKILL.md')));
  rw(home, 'undo');
  assert.deepEqual(JSON.parse(readFileSync(settings, 'utf8')), JSON.parse(before));
  assert.ok(!existsSync(join(home, '.claude', 'skills', 'rwebsite')));
});

test('route hook is silent on chit-chat and fails open on bad input', () => {
  const home = fixtureHome();
  rw(home, 'build');
  const run = (input) => execFileSync(process.execPath, [RW, 'route-hook', '--out', join(home, '.claude', 'rwrapper')], { input, encoding: 'utf8', env: { ...process.env, RWRAPPER_MIN_SCORE: '5' } }); // 6-skill fixture scores far lower than a real library
  assert.equal(run(JSON.stringify({ prompt: 'thanks, that worked' })), '');
  assert.equal(run('not json'), '');
  const report = 'Another Claude session sent a message:\n<agent-message from="x">audit the sitemap robots and canonical tags for indexing</agent-message>';
  assert.equal(run(JSON.stringify({ prompt: report })), '', 'subagent reports are not routed');
  assert.equal(run(JSON.stringify({ prompt: '<task-notification><summary>audit the sitemap robots canonical tags</summary></task-notification>' })), '');
  const hit = JSON.parse(run(JSON.stringify({ prompt: 'audit the sitemap robots and canonical tags for indexing' })));
  assert.match(hit.hookSpecificOutput.additionalContext, /seo-audit/);
});

test('config: ignore leaves a skill alone, pins keep it listed, bad values warn', () => {
  const home = fixtureHome();
  const out = join(home, '.claude', 'rwrapper');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'config.json'), JSON.stringify({ ignore: ['docker-*'], pins: ['gsap-scroll'], minScore: 'high' }));
  const r = execFileSync(process.execPath, [RW, 'build', '--home', home, '--out', out], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  assert.match(r, /rwrapper build/);
  const p = JSON.parse(readFileSync(join(out, 'settings.proposed.json'), 'utf8'));
  assert.equal(p.skillOverrides['docker-patterns'], undefined, 'ignored skills are not hidden');
  assert.equal(p.skillOverrides['gsap-scroll'], undefined, 'pinned skills are not hidden');
  assert.equal(JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8')).ignored, 1);
});

test('cli: version, explain, tree, unknown command', () => {
  const home = fixtureHome();
  rw(home, 'build');
  assert.equal(rw(home, '--version').trim(), JSON.parse(readFileSync(join(dirname(RW), '..', 'package.json'), 'utf8')).version);
  assert.match(rw(home, 'explain', 'ecc-seo-audit-2'), /duplicate of seo-audit/);
  assert.match(rw(home, 'tree'), /rwebsite|rcode/);
  assert.throws(() => rw(home, 'nope'));
});

test('apply twice re-syncs, then one undo still restores settings exactly', () => {
  const home = fixtureHome();
  const settings = join(home, '.claude', 'settings.json');
  const before = readFileSync(settings, 'utf8');
  rw(home, 'apply');
  assert.match(rw(home, 'apply'), /re-applied/);
  rw(home, 'undo');
  assert.deepEqual(JSON.parse(readFileSync(settings, 'utf8')), JSON.parse(before));
});
