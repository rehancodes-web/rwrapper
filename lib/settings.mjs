// Proposes, applies and undoes the listing change. Every apply writes a backup and a state file
// recording exactly what was added, so undo removes only rwrapper's own keys.
import { readFileSync, writeFileSync, existsSync, mkdirSync, cpSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const READ_RULES = ['Read(~/.claude/skills/**)', 'Read(~/.claude/plugins/cache/**)', 'Read(~/.claude/rwrapper/**)'];

export function propose(a, hubs) {
  const hubNames = new Set(hubs.map((h) => h.name));
  const overrides = {};
  for (const r of a.recs) {
    if (r.pinned || hubNames.has(r.name) || r.flags.dmi) continue;
    overrides[r.name] = 'user-invocable-only';
  }
  return { skillOverrides: overrides, permissions: { allow: READ_RULES } };
}

export function listingChars(recs, visible) {
  let n = 0;
  for (const r of recs) if (visible(r)) n += r.name.length + Math.min(r.desc.length, 1536) + 6;
  return n;
}

const readJSON = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {});
const write = (f, o) => writeFileSync(f, JSON.stringify(o, null, 2) + '\n');

export function apply({ home, out, settingsFile, proposal, hubsSrc, extraSkills = [] }) {
  const skillsDir = join(home, '.claude', 'skills');
  const stateFile = join(out, 'state.json');
  if (existsSync(stateFile)) throw new Error('rwrapper is already applied. Run `rw undo` first, or `rw apply --refresh`.');
  const s = readJSON(settingsFile);
  mkdirSync(join(out, 'backups'), { recursive: true });
  const backup = join(out, 'backups', `settings.${Date.now()}.json`);
  write(backup, s);

  const state = { settingsFile, backup, addedOverrides: [], replacedOverrides: {}, addedAllow: [], installed: [], at: new Date().toISOString() };
  state.created = { skillOverrides: !s.skillOverrides, permissions: !s.permissions, allow: !s.permissions?.allow };
  s.skillOverrides ||= {};
  for (const [k, v] of Object.entries(proposal.skillOverrides)) {
    if (k in s.skillOverrides) { if (s.skillOverrides[k] === v) continue; state.replacedOverrides[k] = s.skillOverrides[k]; }
    else state.addedOverrides.push(k);
    s.skillOverrides[k] = v;
  }
  s.permissions ||= {}; s.permissions.allow ||= [];
  for (const rule of proposal.permissions.allow) if (!s.permissions.allow.includes(rule)) { s.permissions.allow.push(rule); state.addedAllow.push(rule); }

  for (const dir of [...readdirSync(hubsSrc).map((n) => ({ n, from: join(hubsSrc, n) })), ...extraSkills]) {
    const dest = join(skillsDir, dir.n);
    if (existsSync(dest)) continue; // never overwrite a skill the user already has
    cpSync(dir.from, dest, { recursive: true });
    state.installed.push(dest);
  }
  write(settingsFile, s);
  write(stateFile, state);
  return state;
}

export function undo({ out }) {
  const stateFile = join(out, 'state.json');
  if (!existsSync(stateFile)) throw new Error('Nothing to undo: rwrapper is not applied.');
  const state = readJSON(stateFile);
  const s = readJSON(state.settingsFile);
  for (const k of state.addedOverrides) delete s.skillOverrides?.[k];
  for (const [k, v] of Object.entries(state.replacedOverrides)) (s.skillOverrides ||= {})[k] = v;
  if (state.created?.skillOverrides && s.skillOverrides && !Object.keys(s.skillOverrides).length) delete s.skillOverrides;
  if (s.permissions?.allow) s.permissions.allow = s.permissions.allow.filter((r) => !state.addedAllow.includes(r));
  if (state.created?.allow && s.permissions && !s.permissions.allow?.length) delete s.permissions.allow;
  if (state.created?.permissions && s.permissions && !Object.keys(s.permissions).length) delete s.permissions;
  write(state.settingsFile, s);
  for (const d of state.installed) rmSync(d, { recursive: true, force: true });
  rmSync(stateFile);
  return state;
}
