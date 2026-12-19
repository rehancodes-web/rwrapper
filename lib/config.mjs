// Optional user config at <out>/config.json. Every key is optional; unknown keys are ignored.
//   minScore       number    hook threshold (env RWRAPPER_MIN_SCORE wins over this)
//   pins           string[]  skills that always stay in the listing
//   ignore         string[]  skills rwrapper never touches; "prefix-*" matches a prefix
//   minCoverage    number    share of the prompt's words the skill must match, 0 to 1 (default 0.3)
//   minDensity     number    hook score per prompt word (default 1)
//   contextWindow  number    tokens in your model's context (default 200000), hub descriptions shrink to fit 1% of it
//   prefer         object    {"loser": "winner"} for same-job rivals: the loser leaves the router and a hook warns when it loads
//   nearDuplicate  number    MinHash similarity for near duplicates, 0.3 to 0.95 (default 0.62)
//   alsoRatio      number    a skill also gets listed in its runner-up hub when that hub scores at least this share of the best, 0.5 to 1.01 (default 0.85, 1.01 turns it off)
//   website        boolean   include the website branch in every build
//   hook           boolean   false turns the prompt hook off without uninstalling
//   trust          string[]  skills you checked by hand: the safety scan still reports them but never quarantines them
//   smallLibrary   number    below this many of your own skills, Claude offers the public skill packs once (default 100000, so everyone is asked; 0 never asks)
//   graphify       bool      install graphify (a code graph tool) and tell Claude to query it first for code questions. off until you turn it on with rwrapper graphify on
//   readRules      bool      add the four read-only Read(...) rules so hubs open skill files without a prompt (default true)
//   strictSafety   bool      quarantine on medium safety findings too, not only high ones (default false)
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const DEFAULTS = { minScore: 13, minCoverage: 0.3, minDensity: 1, contextWindow: 200000, pins: [], ignore: [], trust: [], prefer: {}, nearDuplicate: 0.62, alsoRatio: 0.85, website: false, hook: true, smallLibrary: 100000, graphify: undefined, strictSafety: false, readRules: true };

export function configPath(out) { return join(out, 'config.json'); }

export function loadConfig(out) {
  const f = configPath(out);
  let raw = {};
  if (existsSync(f)) {
    try { raw = JSON.parse(readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { throw new Error(`config.json is not valid JSON: ${e.message}`); }
  }
  return validate(raw);
}

export function validate(raw) {
  const c = { ...DEFAULTS };
  const warn = [];
  const num = (k, lo, hi) => {
    if (raw[k] === undefined) return;
    const v = Number(raw[k]);
    if (Number.isFinite(v) && v >= lo && v <= hi) c[k] = v; else warn.push(`${k} must be a number from ${lo} to ${hi}, using ${DEFAULTS[k]}`);
  };
  const list = (k) => {
    if (raw[k] === undefined) return;
    if (Array.isArray(raw[k]) && raw[k].every((x) => typeof x === 'string')) c[k] = raw[k].map((x) => x.trim()).filter(Boolean);
    else warn.push(`${k} must be a list of skill names`);
  };
  const bool = (k) => {
    if (raw[k] === undefined) return;
    if (typeof raw[k] === 'boolean') c[k] = raw[k]; else warn.push(`${k} must be true or false`);
  };
  num('minScore', 0, 1000); num('nearDuplicate', 0.3, 0.95); num('alsoRatio', 0.5, 1.01); num('minCoverage', 0, 1); num('minDensity', 0, 100); num('contextWindow', 50000, 10000000); num('smallLibrary', 0, 100000);
  list('pins'); list('ignore'); list('trust'); bool('website'); bool('hook'); bool('graphify'); bool('strictSafety'); bool('readRules');
  if (raw.prefer !== undefined) {
    if (raw.prefer && typeof raw.prefer === 'object' && !Array.isArray(raw.prefer) && Object.values(raw.prefer).every((v) => typeof v === 'string')) c.prefer = raw.prefer;
    else warn.push('prefer must map a skill to the rival that should win, like {"seo-checker": "seo-audit"}');
  }
  c.warnings = warn;
  return c;
}

export function ignored(name, patterns) {
  return patterns.some((p) => (p.endsWith('*') ? name.startsWith(p.slice(0, -1)) : name === p));
}

export function writeDefaultConfig(out) {
  const f = configPath(out);
  if (existsSync(f)) return false;
  mkdirSync(out, { recursive: true });
  const { warnings, ...d } = validate({});
  writeFileSync(f, JSON.stringify(d, null, 2) + '\n');
  return true;
}
