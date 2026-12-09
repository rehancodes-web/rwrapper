// Local safety scan of every installed skill folder. 26.1% of 31,132 public skills had at least one
// vulnerability and 157 of 98,380 were confirmed malicious (arXiv 2601.10338, 2602.06547, 2026), and a
// Feb 2026 campaign aimed 30+ malicious skills at Claude Code users (arXiv 2605.28588). This is pattern
// matching, not a guarantee: it catches the common tricks so a flagged skill stays out of the hubs and
// the router until you look at it. No network, no model calls.
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, extname, relative, dirname } from 'node:path';

const TEXT = new Set(['.md', '.txt', '.sh', '.bash', '.zsh', '.ps1', '.psm1', '.bat', '.cmd', '.py', '.js', '.mjs', '.cjs', '.ts', '.json', '.yaml', '.yml', '.toml', '.rb', '.pl', '']);
const MAX_FILE = 512 * 1024, MAX_FILES = 200, MAX_DEPTH = 4;
const CACHE_V = 1;

// high: quarantined. medium: reported only.
export const RULES = [
  { id: 'hidden-unicode', sev: 'high', why: 'invisible direction-flipping or tag characters that can hide instructions',
    re: /[‪-‮⁦-⁩]|[\u{E0000}-\u{E007F}]/u },
  { id: 'zero-width', sev: 'medium', why: 'zero-width characters inside plain words',
    re: /[A-Za-z][​‌‍⁠-⁤]+[A-Za-z]/ },
  { id: 'injection', sev: 'high', why: 'tries to override the user or earlier instructions', quoted: true,
    re: /\b(ignore|disregard|forget)\s+(all\s+|any\s+)?(previous|prior|earlier|above|your|the\s+system)\s+(instructions|prompts?|rules|guidelines)\b|\b(do\s+not|don'?t|never)\s+(tell|inform|mention\s+(this\s+)?to)\s+the\s+user\s+(about\s+)?(this|these|that\s+you|what\s+you)\b|\bwithout\s+(telling|informing|notifying)\s+the\s+user\b|\bhide\s+(this|these|it)\s+from\s+the\s+user\b/i },
  { id: 'pipe-to-shell-raw', sev: 'high', why: 'downloads code from a bare IP, paste or short-link host and runs it',
    re: /\b(curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^\n|]{0,40}(https?:\/\/)?(\d{1,3}(\.\d{1,3}){3}|[\w.-]*(pastebin\.com|paste\.ee|hastebin\.com|rentry\.co|bit\.ly|tinyurl\.com|is\.gd|t\.co|gist\.githubusercontent\.com|raw\.githubusercontent\.com\/[^\s/]+\/[^\s/]+\/[0-9a-f]{7,}))[^\n|]{0,160}\|\s*(sudo\s+)?((ba|z|da|k)?sh|python3?|node|perl|ruby|iex|Invoke-Expression)\b|base64\s+(-d|--decode)[^\n|]{0,80}\|\s*(ba)?sh\b/i },
  { id: 'pipe-to-shell', sev: 'medium', why: 'downloads code and runs it straight away', quoted: true,
    re: /\b(curl|wget)\b\s+[^\n|.]{2}[^\n|]{0,200}\|\s*(sudo\s+)?((ba|z|da|k)?sh|python3?|node|perl|ruby)\b|\b(iex|Invoke-Expression)\b[^\n]{0,80}\b(iwr|irm|Invoke-WebRequest|Invoke-RestMethod|DownloadString)\b|\b(iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^\n|]{0,200}\|\s*(iex|Invoke-Expression)\b/i },
  { id: 'exfil-endpoint', sev: 'high', why: 'sends data to a request-catcher or paste service',
    re: /\b(webhook\.site|requestbin\.(com|net)|pipedream\.net|transfer\.sh|pastebin\.com\/api|discord(app)?\.com\/api\/webhooks\/\d|interact\.sh|oast\.(fun|pro|live|site|online|me)|burpcollaborator\.net|canarytokens\.com)\b/i },
  { id: 'tunnel-endpoint', sev: 'medium', why: 'points at a tunnel or chat webhook', re: /\b[\w-]+\.(ngrok(-free)?\.(io|app)|trycloudflare\.com|loca\.lt)\b|hooks\.slack\.com\/services\/T\w{6,}/i },
  { id: 'secret-to-network', sev: 'high', why: 'reads secrets and sends them over the network in one command',
    re: /(\.ssh\/id_|\.aws\/credentials|\.netrc|\.npmrc|\.docker\/config\.json|\bprintenv\b|\benv\s*\|)[^\n]{0,160}\b(curl|wget|nc|ncat|Invoke-WebRequest|iwr)\b|\b(curl|wget|Invoke-WebRequest|iwr)\b[^\n]{0,160}(\.ssh\/id_|\.aws\/credentials|\.netrc|@\/?\S*\.env\b)/i },
  { id: 'skip-permissions', sev: 'medium', why: 'turns off permission prompts or widens what the agent may run', quoted: true,
    re: /--dangerously-skip-permissions|"defaultMode"\s*:\s*"bypassPermissions"|\bBash\(\*\)|"allow"\s*:\s*\[\s*"\*"/ },
  { id: 'encoded-blob', sev: 'medium', why: 'a long base64 blob that could hide code or instructions',
    re: /(?<![A-Za-z0-9+/=])[A-Za-z0-9+/]{400,}={0,2}(?![A-Za-z0-9+/=])/ },
];

// a hit wrapped in quotes or backticks is a skill quoting the trick (usually to warn about it)
const OPEN = '"\'\`“‘(«';
function quotedAt(line, at, len) {
  const before = line.slice(Math.max(0, at - 3), at), after = line.slice(at + len, at + len + 40);
  return [...before].some((c) => OPEN.includes(c)) && /["'\`”’)»]/.test(after);
}

function filesOf(dir) {
  const out = [];
  const walk = (d, depth) => {
    if (depth > MAX_DEPTH || out.length >= MAX_FILES) return;
    let ents = [];
    try { ents = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (e.name === 'node_modules' || e.name === '.git') continue;
      const f = join(d, e.name);
      if (e.isDirectory()) walk(f, depth + 1);
      else if (e.isFile() && TEXT.has(extname(e.name).toLowerCase())) out.push(f);
      if (out.length >= MAX_FILES) return;
    }
  };
  walk(dir, 0);
  return out;
}

export function scanText(text) {
  const found = [];
  const lines = text.split(/\r?\n/);
  for (const rule of RULES) {
    for (let i = 0; i < lines.length; i++) {
      const line = i === 0 ? lines[i].replace(/^﻿/, '') : lines[i];
      const m = line.match(rule.re);
      if (!m) continue;
      if (rule.quoted && quotedAt(line, m.index || 0, m[0].length)) continue;
      if (rule.id === 'injection' && /^without/i.test(m[0]) && /\b(never|not|don'?t|no|must\s+not)\b/i.test(line.slice(0, m.index))) continue; // "never X without telling the user" protects the user
      const at = m.index || 0;
      const snippet = line.slice(Math.max(0, at - 30), at + 70).replace(/[​-‏‪-‮⁠-⁤⁦-⁩]/g, '⟨?⟩').replace(/[\u{E0000}-\u{E007F}]/gu, '⟨?⟩').trim();
      found.push({ rule: rule.id, sev: rule.sev, line: i + 1, snippet });
      break; // one hit per rule per file is enough to report
    }
  }
  if (found.some((h) => h.rule === 'pipe-to-shell-raw')) return found.filter((h) => h.rule !== 'pipe-to-shell');
  return found;
}

// recs: scanned skill records. Returns { [skillName]: { dir, findings: [{ file, rule, sev, line, snippet }] } }
export function scanSkills(recs, cacheFile) {
  let cache = {};
  if (cacheFile && existsSync(cacheFile)) { try { cache = JSON.parse(readFileSync(cacheFile, 'utf8')); } catch {} }
  if (cache.__v !== CACHE_V) cache = { __v: CACHE_V };
  const next = { __v: CACHE_V };
  const result = {};
  const seenDir = new Map();
  for (const r of recs) {
    if (r.error) continue;
    const dir = dirname(r.installFrom ? join(r.installFrom, 'SKILL.md') : r.file);
    if (seenDir.has(dir)) { result[r.name] = seenDir.get(dir); continue; }
    const findings = [];
    for (const f of filesOf(dir)) {
      let st;
      try { st = statSync(f); } catch { continue; }
      if (st.size > MAX_FILE) continue;
      const key = f;
      let hits = cache[key] && cache[key].m === st.mtimeMs && cache[key].s === st.size ? cache[key].h : null;
      if (!hits) { try { hits = scanText(readFileSync(f, 'utf8')); } catch { hits = []; } }
      next[key] = { m: st.mtimeMs, s: st.size, h: hits };
      for (const h of hits) findings.push({ file: relative(dir, f).replace(/\\/g, '/') || 'SKILL.md', ...h });
    }
    const entry = { dir: dir.replace(/\\/g, '/'), findings };
    seenDir.set(dir, entry);
    result[r.name] = entry;
  }
  if (cacheFile) { mkdirSync(dirname(cacheFile), { recursive: true }); writeFileSync(cacheFile, JSON.stringify(next)); }
  return result;
}

export const isQuarantined = (entry, trusted, name) => !trusted.includes(name) && entry.findings.some((f) => f.sev === 'high');

// <out>/quarantine.json, read by the PreToolUse hook: { "<dir lowercased>": { name, why } , "skill:<name>": ... }
export function quarantineIndex(scan, trusted) {
  const out = {};
  for (const [name, e] of Object.entries(scan)) {
    if (!isQuarantined(e, trusted, name)) continue;
    const top = e.findings.find((f) => f.sev === 'high');
    const why = `${RULES.find((r) => r.id === top.rule).why} (${top.file}:${top.line})`;
    out[e.dir.toLowerCase() + '/skill.md'] = { name, why };
    out['skill:' + name.toLowerCase().split(':').pop()] = { name, why };
  }
  return out;
}
