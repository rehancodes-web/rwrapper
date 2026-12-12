// Proposes, applies and undoes the listing change. Every apply writes a backup and a state file
// recording exactly what was added, so undo removes only rwrapper's own keys.
import { existsSync, mkdirSync, cpSync, rmSync, rmdirSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { readJSON, writeJSON } from './fsx.mjs';

// only what a hub points Claude at: skill folders (not plugin code, hooks or scripts at a plugin's root)
// and rwrapper's own hub and tree files (not its state, config or the pack download cache)
export const READ_RULES = ['Read(~/.claude/skills/**)', 'Read(~/.claude/plugins/cache/*/*/*/skills/**)', 'Read(~/.claude/rwrapper/hubs/**)', 'Read(~/.claude/rwrapper/tree/**)'];

const HIDDEN = 'user-invocable-only';

export function propose(a, hubs, { readRules = true } = {}) {
  const hubNames = new Set(hubs.map((h) => h.name));
  const overrides = {};
  for (const r of a.recs) {
    if (r.pinned || hubNames.has(r.name) || r.flags.dmi) continue;
    overrides[r.name] = HIDDEN;
  }
  return { skillOverrides: overrides, permissions: { allow: readRules ? READ_RULES : [] } };
}

export function listingChars(recs, visible) {
  let n = 0;
  for (const r of recs) if (visible(r)) n += r.name.length + Math.min(r.desc.length, 1536) + 6;
  return n;
}

function readSettings(file, { blankOk = false } = {}) {
  // before apply, a blank settings.json is a fresh install. after apply a blank one means something wiped it, so undo stops
  const s = blankOk && existsSync(file) && !readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim() ? {} : readJSON(file);
  const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  if (!object(s)) throw new Error(`${file} should hold a JSON object ({ ... }). Nothing was changed`);
  for (const key of ['skillOverrides', 'permissions']) {
    if (key in s && !object(s[key])) throw new Error(`"${key}" in ${file} is not an object. Nothing was changed`);
  }
  if (s.permissions?.allow !== undefined && !Array.isArray(s.permissions.allow)) throw new Error(`"permissions.allow" in ${file} is not a list. Nothing was changed`);
  return s;
}

export function apply({ home, out, settingsFile, proposal, hubsSrc, extraSkills = [] }) {
  const skillsDir = join(home, '.claude', 'skills');
  const stateFile = join(out, 'state.json');
  if (existsSync(stateFile)) throw new Error('rwrapper is already applied. Run `rwrapper undo` first, or run `rwrapper apply` again to re-sync.');
  // read first: a settings.json we can't parse stops everything before a single file is touched
  const fileExisted = existsSync(settingsFile);
  const s = readSettings(settingsFile, { blankOk: true });
  mkdirSync(join(out, 'backups'), { recursive: true });
  const backup = join(out, 'backups', `settings.${Date.now()}.json`);
  writeJSON(backup, s);

  const state = { settingsFile, backup, addedOverrides: [], replacedOverrides: {}, addedAllow: [], installed: [], at: new Date().toISOString() };
  state.created = { file: !fileExisted, skillsDir: !existsSync(skillsDir), skillOverrides: !s.skillOverrides, permissions: !s.permissions, allow: !s.permissions?.allow };
  s.skillOverrides ||= {};
  for (const [k, v] of Object.entries(proposal.skillOverrides)) {
    if (k in s.skillOverrides) { if (s.skillOverrides[k] === v) continue; state.replacedOverrides[k] = s.skillOverrides[k]; }
    else state.addedOverrides.push(k);
    s.skillOverrides[k] = v;
  }
  s.permissions ||= {}; s.permissions.allow ||= [];
  for (const rule of proposal.permissions.allow) if (!s.permissions.allow.includes(rule)) { s.permissions.allow.push(rule); state.addedAllow.push(rule); }

  // all or nothing: if a copy fails (disk full, permissions), take out what was copied and stop
  // before settings.json changes, so a failed apply leaves nothing behind for undo to miss
  try {
    const hubDirs = existsSync(hubsSrc) ? readdirSync(hubsSrc).map((n) => ({ n, from: join(hubsSrc, n) })) : [];
    for (const dir of [...hubDirs, ...extraSkills]) {
      const dest = join(skillsDir, dir.n);
      if (existsSync(dest)) continue; // never overwrite a skill the user already has
      cpSync(dir.from, dest, { recursive: true });
      state.installed.push(dest);
    }
    writeJSON(stateFile, state); // state first: if the settings write fails, undo still knows what was copied
    writeJSON(settingsFile, s);
  } catch (e) {
    for (const d of state.installed) rmSync(d, { recursive: true, force: true });
    if (state.created.skillsDir) try { rmdirSync(skillsDir); } catch {}
    rmSync(stateFile, { force: true });
    throw new Error(`apply failed and was rolled back, your settings and skills are as they were: ${e.message}`);
  }
  return state;
}

export function undo({ out }) {
  const stateFile = join(out, 'state.json');
  if (!existsSync(stateFile)) throw new Error('Nothing to undo: rwrapper is not applied.');
  const state = readJSON(stateFile);
  // read settings.json before removing anything: if it can't be parsed, stop with everything still in place
  const hasSettings = existsSync(state.settingsFile);
  const s = hasSettings ? readSettings(state.settingsFile) : null;
  if (s) {
    for (const k of state.addedOverrides) {
      if (s.skillOverrides?.[k] === HIDDEN) delete s.skillOverrides[k];
    }
    for (const [k, v] of Object.entries(state.replacedOverrides)) {
      if (s.skillOverrides?.[k] === HIDDEN) s.skillOverrides[k] = v;
    }
    if (state.created?.skillOverrides && s.skillOverrides && !Object.keys(s.skillOverrides).length) delete s.skillOverrides;
    if (Array.isArray(s.permissions?.allow)) s.permissions.allow = s.permissions.allow.filter((r) => !state.addedAllow.includes(r));
    if (state.created?.allow && s.permissions && !s.permissions.allow?.length) delete s.permissions.allow;
    if (state.created?.permissions && s.permissions && !Object.keys(s.permissions).length) delete s.permissions;
    // apply made settings.json and nothing else went in since: remove it again
    if (state.created?.file && !Object.keys(s).length) rmSync(state.settingsFile, { force: true });
    else writeJSON(state.settingsFile, s);
  } // settings.json deleted since apply: nothing of ours is left in it, so don't create one
  const skillsDir = state.installed[0] ? dirname(state.installed[0]) : null;
  for (const d of state.installed) rmSync(d, { recursive: true, force: true });
  if (state.created?.skillsDir && skillsDir) try { rmdirSync(skillsDir); } catch { /* not empty: skills were added since */ }
  rmSync(stateFile);
  return state;
}
