#!/usr/bin/env node
// Entry point for the plugin hooks. They run on every prompt, every session start and every
// Skill or Read call, so this loads only the code each hook needs instead of the whole CLI.
// Hooks never fail loudly: anything unexpected exits quietly and Claude Code carries on.
import { homedir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { existsSync, statSync, readdirSync, mkdirSync, openSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const quiet = (e) => { if (process.env.RWRAPPER_DEBUG) console.error(e); process.exit(0); };
process.on('uncaughtException', quiet);
process.on('unhandledRejection', quiet);

const HOME = process.env.RWRAPPER_USER_HOME || homedir();
const OUT = process.env.RWRAPPER_HOME || join(HOME, '.claude', 'rwrapper');
const CLI = join(dirname(fileURLToPath(import.meta.url)), 'rw.mjs');

switch (process.argv[2]) {
  case 'route-hook': {
    if (!existsSync(join(OUT, 'route.json'))) break; // not built yet: nothing to route with
    const { runHook } = await import('../lib/route.mjs');
    await runHook(OUT);
    break;
  }
  case 'rival-hook': {
    // most Read calls happen with nothing to flag: answer before loading any routing code
    if (!existsSync(join(OUT, 'rivals.json')) && !existsSync(join(OUT, 'quarantine.json'))) break;
    const { runRivalHook } = await import('../lib/conflicts.mjs');
    await runRivalHook(OUT);
    break;
  }
  case 'refresh': {
    const m = join(OUT, 'manifest.json');
    await setupGraphify();
    if (!existsSync(m)) { await firstRun(); break; }
    // what Claude gets told at session start, sent as one block
    const notes = [await offerPacks(m), await setupSummary(m), await searchNote(m), await graphifyHint()].filter(Boolean);
    if (notes.length) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: notes.join('\n\n') } }));
    const { skillRoots } = await import('../lib/scan.mjs');
    if (!stale(statSync(m).mtimeMs, skillRoots(HOME))) break;
    spawn(process.execPath, [CLI, 'build', '--home', HOME, '--out', OUT], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    break;
  }
}

// a skill folder or SKILL.md newer than the last build means something changed
function stale(built, roots) {
  for (const r of roots) {
    let ents;
    try { if (statSync(r.dir).mtimeMs > built) return true; ents = readdirSync(r.dir); } catch { continue; }
    for (const d of ents) { try { if (statSync(join(r.dir, d, 'SKILL.md')).mtimeMs > built) return true; } catch {} }
  }
  return false;
}

// a small library gets one question from Claude: fetch the public packs and graph everything, or
// stay with what they have. asked once, in one session, then never again (pack add still works)
async function offerPacks(manifestFile) {
  const { readFileSync } = await import('node:fs');
  const { loadPacks, savePacks, offerText, recommendDomains } = await import('../lib/packs.mjs');
  const { loadConfig } = await import('../lib/config.mjs');
  const st = loadPacks(OUT);
  if (st.decision || (st.offered || 0) >= 1) return ''; // asked once, answered or not
  const lim = loadConfig(OUT).smallLibrary;
  const m = JSON.parse(readFileSync(manifestFile, 'utf8'));
  const own = m.skills - (m.install?.length || 0);
  if (!lim || own >= lim) return '';
  st.offered = (st.offered || 0) + 1;
  savePacks(OUT, st);
  const launcher = existsSync(join(OUT, 'rw.mjs')) ? join(OUT, 'rw.mjs') : CLI; // the short path, kept current by install
  const cmd = `node "${launcher.replace(/\\/g, '/')}"`;
  const cwd = (await stdinJSON()).cwd;
  return offerText({ skills: own, hubs: m.hubs, cmd, recommend: cwd && resolve(cwd) !== resolve(HOME) ? recommendDomains(cwd) : [] });
}

// the first session after the tree is applied: one line for the user on what changed, then never again
async function setupSummary(manifestFile) {
  const { readFileSync, writeFileSync } = await import('node:fs');
  const mark = join(OUT, 'summary-shown');
  if (!existsSync(join(OUT, 'state.json')) || existsSync(mark)) return '';
  writeFileSync(mark, new Date().toISOString());
  const m = JSON.parse(readFileSync(manifestFile, 'utf8'));
  let held = 0;
  try { held = JSON.parse(readFileSync(join(OUT, 'safety.json'), 'utf8')).quarantined.length; } catch {}
  const k = (x) => (x >= 1000 ? (x / 1000).toFixed(1) + 'k' : String(x));
  const launcher = existsSync(join(OUT, 'rw.mjs')) ? join(OUT, 'rw.mjs') : CLI;
  const cmd = `node "${launcher.replace(/\\/g, '/')}"`;
  return `[rwrapper] Setup finished. In one short line at the start of your first reply, tell the user: ${m.skills} skills are now sorted into ${m.hubs} hubs, and the skill listing Claude loads every session went from about ${k(m.listing.beforeTokens)} to ${k(m.listing.afterTokens)} tokens${held ? `; the safety scan held back ${held} skill${held === 1 ? '' : 's'} (\`${cmd} safety\` shows why)` : ''}; \`${cmd} undo\` reverses everything. Then carry on with what they asked.`;
}

// for people who turned graphify on: point Claude at the project's graph if it has one, or at
// building it if it doesn't
// once the listing is cut down to hubs, Claude needs to know it can search the rest
async function searchNote(manifestFile) {
  if (!existsSync(join(OUT, 'state.json'))) return '';
  const { readFileSync } = await import('node:fs');
  const { loadConfig } = await import('../lib/config.mjs');
  if (!loadConfig(OUT).hook) return '';
  const { findNote } = await import('../lib/find.mjs');
  const launcher = existsSync(join(OUT, 'rw.mjs')) ? join(OUT, 'rw.mjs') : CLI;
  return findNote(`node "${launcher.replace(/\\/g, '/')}"`, JSON.parse(readFileSync(manifestFile, 'utf8')).skills);
}

async function graphifyHint() {
  const { loadConfig } = await import('../lib/config.mjs');
  const { graphifyOn, graphifyNote, graphifyInstalledNote } = await import('../lib/graphify.mjs');
  if (!graphifyOn(loadConfig(OUT), OUT)) return '';
  const input = await stdinJSON();
  return [graphifyInstalledNote(OUT), graphifyNote(input.cwd || process.cwd(), HOME, OUT)].filter(Boolean).join('\n');
}

// hook input arrives on stdin as JSON. a terminal or an empty pipe gives {}
var stdinOnce; // var, not let: the switch at the top runs before this line
function stdinJSON() {
  if (process.stdin.isTTY) return Promise.resolve({});
  return (stdinOnce ||= new Promise((res) => {
    let s = '';
    const done = () => { try { res(JSON.parse(s || '{}')); } catch { res({}); } };
    process.stdin.setEncoding('utf8').on('data', (d) => { s += d; }).on('end', done).on('error', () => res({}));
    setTimeout(done, 300).unref();
  }));
}

// output goes to <out>/<command>.log, so a background install can be read back afterwards
function background(...args) {
  let out = 'ignore';
  try { mkdirSync(OUT, { recursive: true }); out = openSync(join(OUT, `${args[0]}.log`), 'w'); } catch {}
  spawn(process.execPath, [CLI, ...args, '--home', HOME, '--out', OUT], { detached: true, stdio: ['ignore', out, out], windowsHide: true }).unref();
}

// the plugin was added with /plugin and nothing is built yet: build the tree in the background now
// (no settings change) and have Claude ask the user the one question that finishes the setup
async function firstRun() {
  const { mkdirSync, writeFileSync } = await import('node:fs');
  const mark = join(OUT, 'firstrun.json');
  if (existsSync(mark)) return; // already started, the build is on its way
  mkdirSync(OUT, { recursive: true });
  writeFileSync(mark, JSON.stringify({ at: new Date().toISOString() }));
  background('firstrun');
  const { skillRoots } = await import('../lib/scan.mjs');
  let own = 0;
  for (const r of skillRoots(HOME)) { try { own += readdirSync(r.dir).length; } catch {} }
  const { offerText, recommendDomains } = await import('../lib/packs.mjs');
  const cwd = (await stdinJSON()).cwd;
  const launcher = existsSync(join(OUT, 'rw.mjs')) ? join(OUT, 'rw.mjs') : CLI;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext:
    '[rwrapper] rwrapper was just added. It is sorting the installed skills into a graph of hubs in the background.\n'
    + offerText({ skills: own, hubs: 0, cmd: `node "${launcher.replace(/\\/g, '/')}"`, apply: true, graphify: existsSync(join(OUT, 'graphify-started')), recommend: cwd && resolve(cwd) !== resolve(HOME) ? recommendDomains(cwd) : [] }) } }));
  const { loadPacks, savePacks } = await import('../lib/packs.mjs');
  const st = loadPacks(OUT); st.offered = (st.offered || 0) + 1; savePacks(OUT, st);
}

// "graphify": true in config.json installs it once, in the background. nothing is installed otherwise
async function setupGraphify() {
  if (existsSync(join(OUT, 'graphify.json')) || existsSync(join(OUT, 'graphify-started'))) return;
  const { loadConfig } = await import('../lib/config.mjs');
  if (loadConfig(OUT).graphify !== true) return;
  const { mkdirSync, writeFileSync } = await import('node:fs');
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'graphify-started'), new Date().toISOString());
  background('graphify');
}
