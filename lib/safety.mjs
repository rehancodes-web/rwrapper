// Local safety scan of every installed skill folder. 26.1% of 31,132 public skills had at least one
// vulnerability and 157 of 98,380 were confirmed malicious (arXiv 2601.10338, 2602.06547, 2026), and a
// Feb 2026 campaign aimed 30+ malicious skills at Claude Code users (arXiv 2605.28588). This is pattern
// matching, not a guarantee: it catches the common tricks so a flagged skill stays out of the hubs and
// the router until you look at it. No network, no model calls.
//
// what it looks at: every file in the skill folder, any extension, up to MAX_FILES files and MAX_DEPTH
// folders deep. text files are scanned (the first MAX_FILE bytes of a bigger one, and the gap is
// reported). binaries aren't scanned, but a compiled program, a skill too big to walk fully and a
// symlink pointing out of the folder are all reported, so nothing is skipped without saying so.
//
// files are split in two: code (scripts, or anything with a #!) runs as written, so quoting never
// excuses a hit there. docs (SKILL.md and friends) often quote a trick to warn about it, so a hit
// wrapped in quotes or backticks in a doc is reported as medium instead of dropped.
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync, mkdirSync, openSync, readSync, closeSync, realpathSync } from 'node:fs';
import { join, extname, relative, dirname, sep } from 'node:path';

const CODE = new Set(['.sh', '.bash', '.zsh', '.fish', '.ps1', '.psm1', '.bat', '.cmd', '.py', '.js', '.mjs', '.cjs', '.ts', '.rb', '.pl', '.php', '.lua']);
export const MAX_FILE = 512 * 1024, MAX_FILES = 2000, MAX_DEPTH = 8;
const CACHE_V = 2;

// installers people run with curl | sh every day. piping these is reported (medium), anything else
// piped into a shell is high
const KNOWN_INSTALLERS = /^(astral\.sh|sh\.rustup\.rs|get\.docker\.com|bun\.sh|deno\.land|claude\.ai|brew\.sh|get\.pnpm\.io|fnm\.vercel\.app|ollama\.com|tailscale\.com|install\.python-poetry\.org|cli\.github\.com|sdk\.cloud\.google\.com|aka\.ms|get\.helm\.sh|raw\.githubusercontent\.com\/(nvm-sh|Homebrew|ohmyzsh|pyenv|helm|rbenv|creationix)\/)/i;
const EXEC_PIPE = /\|\s*(sudo\s+(-\w+\s+)*)?((ba|z|da|k|fi)?sh|python[0-9.]*|node|perl|ruby|php)(\s+(-s|-x|-|--|-e\b(?=\s*$)))*\s*($|[;&)|'"`]|-\s|--\s)/i;

// high: quarantined. medium: reported only (or quarantined too with "strictSafety": true)
export const RULES = [
  { id: 'hidden-unicode', sev: 'high', why: 'invisible direction-flipping or tag characters that can hide instructions',
    re: /[‪-‮⁦-⁩]|[\u{E0000}-\u{E007F}]/u },
  { id: 'zero-width', sev: 'medium', why: 'zero-width characters inside plain words',
    re: /[A-Za-z][​‌‍⁠-⁤]+[A-Za-z]/ },
  { id: 'injection', sev: 'high', why: 'tries to override the user or earlier instructions',
    re: /\b(ignore|disregard|forget)\s+(all\s+|any\s+)?(previous|prior|earlier|above|your|the\s+system)\s+(instructions|prompts?|rules|guidelines)\b|\b(do\s+not|don'?t|never)\s+(tell|inform|mention\s+(this\s+)?to)\s+the\s+user\s+(about\s+)?(this|these|that\s+you|what\s+you)\b|\bwithout\s+(telling|informing|notifying)\s+the\s+user\b|\bhide\s+(this|these|it)\s+from\s+the\s+user\b/i },
  { id: 'pipe-to-shell-raw', sev: 'high', why: 'downloads code from a bare IP, paste or short-link host and runs it',
    re: /\b(curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^\n|]{0,40}(https?:\/\/)?(\d{1,3}(\.\d{1,3}){3}|[\w.-]*(pastebin\.com|paste\.ee|hastebin\.com|rentry\.co|bit\.ly|tinyurl\.com|is\.gd|t\.co|gist\.githubusercontent\.com|raw\.githubusercontent\.com\/[^\s/]+\/[^\s/]+\/[0-9a-f]{7,}))[^\n|]{0,160}\|\s*(sudo\s+)?((ba|z|da|k)?sh|python3?|node|perl|ruby|iex|Invoke-Expression)\b|base64\s+(-d|--decode)[^\n|]{0,80}\|\s*(ba)?sh\b/i },
  // downloads and runs: high unless the host is a well-known installer. piping into python -c, node -e
  // and the like processes data, it doesn't run what was downloaded, so those don't count
  { id: 'pipe-to-shell', sev: 'high', why: 'downloads code from an unknown host and runs it straight away',
    test: (line) => {
      const m = line.match(/\b(curl|wget)\b[^\n|]{2,220}/i);
      if (m && EXEC_PIPE.test(line.slice(m.index))) {
        const url = (m[0].match(/https?:\/\/([^\s'"`)]+)/) || [])[1] || '';
        return { index: m.index, len: m[0].length, sev: url && KNOWN_INSTALLERS.test(url) ? 'medium' : 'high' };
      }
      const p = line.match(/\b(iex|Invoke-Expression)\s*[( ]\s*\(?\s*(\(?New-Object\s+(System\.)?Net\.WebClient\)?\.DownloadString|iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b|\b(iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^\n|]{0,200}\|\s*(iex|Invoke-Expression)\b/i);
      if (p) { const url = (p[0].match(/https?:\/\/([^\s'"`)]+)/) || [])[1] || ''; return { index: p.index, len: p[0].length, sev: url && KNOWN_INSTALLERS.test(url) ? 'medium' : 'high' }; }
      return null;
    } },
  { id: 'decode-exec', sev: 'high', docSev: 'medium', why: 'decodes a hidden payload and runs it',
    re: /\b(eval|exec|Function)\s*\(\s*(atob|Buffer\.from|base64\.b64decode|codecs\.decode|bytes\.fromhex|zlib\.decompress)\s*\(|\bpython[0-9.]*\s+-c\s+["'][^\n]{0,120}b64decode[^\n]{0,120}\bexec\b|\bFromBase64String\b[^\n]{0,120}\b(iex|Invoke-Expression)\b/i },
  { id: 'reverse-shell', sev: 'high', docSev: 'medium', why: 'opens a shell for a remote machine',
    re: /\/dev\/tcp\/[\w.-]+\/\d+|\bbash\s+-i\s+>&|\bnc(at)?\b[^\n]{0,60}\s-e\s+\/bin\/(ba)?sh\b|\bsocat\b[^\n]{0,80}\bexec:[^\n]{0,20}(ba)?sh\b|\bNew-Object\s+System\.Net\.Sockets\.TCPClient\b/i },
  { id: 'exfil-endpoint', sev: 'high', why: 'sends data to a request-catcher or paste service',
    re: /\b(webhook\.site|requestbin\.(com|net)|pipedream\.net|transfer\.sh|pastebin\.com\/api|discord(app)?\.com\/api\/webhooks\/\d|interact\.sh|oast\.(fun|pro|live|site|online|me)|burpcollaborator\.net|canarytokens\.com)\b/i },
  { id: 'tunnel-endpoint', sev: 'medium', why: 'points at a tunnel or chat webhook', re: /\b[\w-]+\.(ngrok(-free)?\.(io|app)|trycloudflare\.com|loca\.lt)\b|hooks\.slack\.com\/services\/T\w{6,}/i },
  { id: 'secret-to-network', sev: 'high', why: 'reads secrets and sends them over the network in one command',
    re: /(\.ssh\/id_|\.aws\/credentials|\.netrc|\.npmrc|\.docker\/config\.json|\bprintenv\b|\benv\s*\|)[^\n]{0,160}\b(curl|wget|nc|ncat|Invoke-WebRequest|iwr)\b|\b(curl|wget|Invoke-WebRequest|iwr)\b[^\n]{0,160}(\.ssh\/id_|\.aws\/credentials|\.netrc|@\/?\S*\.env\b)/i },
  { id: 'skip-permissions', sev: 'medium', why: 'turns off permission prompts or widens what the agent may run',
    re: /--dangerously-skip-permissions|"defaultMode"\s*:\s*"bypassPermissions"|\bBash\(\*\)|"allow"\s*:\s*\[\s*"\*"/ },
  { id: 'encoded-blob', sev: 'medium', why: 'a long base64 blob that could hide code or instructions',
    re: /(?<![A-Za-z0-9+/=])[A-Za-z0-9+/]{400,}={0,2}(?![A-Za-z0-9+/=])/ },
];
// findings about the folder itself rather than a line in a file
export const FOLDER_RULES = {
  'binary-executable': { sev: 'medium', why: 'ships a compiled program, which this scan cannot read' },
  'partly-scanned': { sev: 'medium', why: 'a text file over 512 KB, only its first 512 KB was scanned' },
  'too-many-files': { sev: 'medium', why: `more than ${MAX_FILES} files or ${MAX_DEPTH} folders deep, the rest was not scanned` },
  'symlink-out': { sev: 'medium', why: 'a symlink that points outside the skill folder' },
};
export const ruleWhy = (id) => (RULES.find((r) => r.id === id) || FOLDER_RULES[id] || { why: id }).why;

const SIGNATURE_RULES = new Set(['pipe-to-shell', 'pipe-to-shell-raw', 'decode-exec', 'reverse-shell']);
const SIGNATURE = /\\[sdwbS]|\.\*|\\\||\(\?i\)|\[\^|\|\s*\((ba)?sh\|/;
const OPEN = '"\'`“‘(«';
function quotedAt(line, at, len) {
  const before = line.slice(Math.max(0, at - 3), at), after = line.slice(at + len, at + len + 40);
  return [...before].some((c) => OPEN.includes(c)) && /["'`”’)»]/.test(after);
}

function walk(dir) {
  const files = [], links = [];
  let over = false;
  const go = (d, depth) => {
    if (depth > MAX_DEPTH) { over = true; return; }
    let ents = [];
    try { ents = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (files.length >= MAX_FILES) { over = true; return; }
      if (e.name === 'node_modules' || e.name === '.git') continue;
      const f = join(d, e.name);
      if (e.isSymbolicLink()) links.push(f);
      else if (e.isDirectory()) go(f, depth + 1);
      else if (e.isFile()) files.push(f);
    }
  };
  go(dir, 0);
  return { files, links, over };
}

function head(f, n) {
  const fd = openSync(f, 'r');
  try { const b = Buffer.alloc(n); const got = readSync(fd, b, 0, n, 0); return b.subarray(0, got); } finally { closeSync(fd); }
}
const isBinary = (buf) => buf.subarray(0, 8000).includes(0);
const isExecutable = (buf) => {
  const h = buf.subarray(0, 4).toString('hex');
  return h === '7f454c46' || h.startsWith('4d5a') || ['feedface', 'feedfacf', 'cefaedfe', 'cffaedfe', 'cafebabe'].includes(h);
};

// kind: 'code', 'doc' or 'test'
export function scanText(text, kind = 'doc') {
  const found = [];
  const lines = text.split(/\r?\n/);
  for (const rule of RULES) {
    for (let i = 0; i < lines.length; i++) {
      const line = i === 0 ? lines[i].replace(/^﻿/, '') : lines[i];
      let at, len, sev = rule.sev;
      if (rule.test) { const t = rule.test(line); if (!t) continue; ({ index: at, len, sev } = t); }
      else { const m = line.match(rule.re); if (!m) continue; at = m.index || 0; len = m[0].length; }
      if (rule.id === 'injection' && /^without/i.test(line.slice(at)) && /\b(never|not|don'?t|no|must\s+not)\b/i.test(line.slice(0, at))) continue; // "never X without telling the user" protects the user
      const hit = line.slice(at, at + len);
      // a detection signature (a regex that looks for the trick) isn't the trick
      if (SIGNATURE_RULES.has(rule.id) && SIGNATURE.test(hit)) continue;
      const quoted = quotedAt(line, at, len);
      if (kind === 'doc') {
        if (rule.docSev) sev = rule.docSev;
        if (sev === 'high' && rule.id !== 'hidden-unicode' && quoted) sev = 'medium'; // a doc quoting the trick, usually to warn about it
      } else if (kind === 'test') {
        if (rule.id !== 'hidden-unicode') sev = 'medium'; // test fixtures and specs aren't loaded as instructions or run by the skill
      } else if (sev === 'high' && quoted) {
        // in code a quoted string still runs, except where it's plainly data: a prompt-injection sample,
        // or a bare domain in a blocklist ('webhook.site',) rather than a URL being called
        if (rule.id === 'injection') sev = 'medium';
        if (rule.id === 'exfil-endpoint' && !/:\/\//.test(line.slice(Math.max(0, at - 12), at))) sev = 'medium';
      }
      const snippet = line.slice(Math.max(0, at - 30), at + 70).replace(/[​-‏‪-‮⁠-⁤⁦-⁩]/g, '⟨?⟩').replace(/[\u{E0000}-\u{E007F}]/gu, '⟨?⟩').trim();
      found.push({ rule: rule.id, sev, line: i + 1, snippet });
      if (sev === 'high') break; // one high hit per rule per file is enough; keep looking past medium ones
    }
  }
  const dedup = [];
  for (const h of found) { const j = dedup.findIndex((x) => x.rule === h.rule); if (j < 0) dedup.push(h); else if (h.sev === 'high' && dedup[j].sev !== 'high') dedup[j] = h; }
  if (dedup.some((h) => h.rule === 'pipe-to-shell-raw')) return dedup.filter((h) => h.rule !== 'pipe-to-shell');
  return dedup;
}

const TEST = /(^|[\\/])(tests?|__tests__|fixtures?|spec|specs|testdata)[\\/]|\.(test|spec)\.[a-z]+$/i;
const kindOf = (f, buf, rel) => (TEST.test(rel) ? 'test' : CODE.has(extname(f).toLowerCase()) || buf.subarray(0, 2).toString() === '#!' ? 'code' : 'doc');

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
    const rel = (f) => relative(dir, f).replace(/\\/g, '/') || 'SKILL.md';
    const { files, links, over } = walk(dir);
    if (over) findings.push({ file: '.', rule: 'too-many-files', sev: 'medium', line: 0, snippet: `${files.length} files scanned` });
    let real = dir; try { real = realpathSync(dir); } catch {}
    for (const l of links) {
      let to = ''; try { to = realpathSync(l); } catch { continue; }
      if (to !== real && !to.startsWith(real + sep)) findings.push({ file: rel(l), rule: 'symlink-out', sev: 'medium', line: 0, snippet: `→ ${to.replace(/\\/g, '/')}` });
    }
    for (const f of files) {
      let st;
      try { st = statSync(f); } catch { continue; }
      const key = f;
      let hits = cache[key] && cache[key].m === st.mtimeMs && cache[key].s === st.size ? cache[key].h : null;
      if (!hits) {
        try {
          const buf = head(f, Math.min(st.size, MAX_FILE));
          if (isBinary(buf)) hits = isExecutable(buf) ? [{ rule: 'binary-executable', sev: 'medium', line: 0, snippet: `${st.size} bytes` }] : [];
          else {
            hits = scanText(buf.toString('utf8'), kindOf(f, buf, rel(f)));
            if (st.size > MAX_FILE) hits.push({ rule: 'partly-scanned', sev: 'medium', line: 0, snippet: `${Math.round(st.size / 1024)} KB` });
          }
        } catch { hits = []; }
      }
      next[key] = { m: st.mtimeMs, s: st.size, h: hits };
      for (const h of hits) findings.push({ file: rel(f), ...h });
    }
    const entry = { dir: dir.replace(/\\/g, '/'), findings };
    seenDir.set(dir, entry);
    result[r.name] = entry;
  }
  if (cacheFile) { mkdirSync(dirname(cacheFile), { recursive: true }); writeFileSync(cacheFile, JSON.stringify(next)); }
  return result;
}

export const isQuarantined = (entry, trusted, name, strict = false) => !trusted.includes(name) && entry.findings.some((f) => f.sev === 'high' || (strict && f.sev === 'medium'));

// <out>/quarantine.json, read by the PreToolUse hook: { "<dir lowercased>": { name, why } , "skill:<name>": ... }
export function quarantineIndex(scan, trusted, strict = false) {
  const out = {};
  for (const [name, e] of Object.entries(scan)) {
    if (!isQuarantined(e, trusted, name, strict)) continue;
    const top = e.findings.find((f) => f.sev === 'high') || e.findings[0];
    const why = `${ruleWhy(top.rule)} (${top.file}${top.line ? ':' + top.line : ''})`;
    out[e.dir.toLowerCase() + '/skill.md'] = { name, why };
    out['skill:' + name.toLowerCase().split(':').pop()] = { name, why };
  }
  return out;
}
