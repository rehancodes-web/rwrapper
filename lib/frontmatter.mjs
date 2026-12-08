// Small YAML-frontmatter reader: enough for SKILL.md (scalars, folded/literal blocks, lists, nested maps as text).
const unquote = (v) => {
  v = v.trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  return v.replace(/\\"/g, '"');
};

export function parseFrontmatter(src) {
  src = String(src).replace(/^﻿/, '');
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(\r?\n|$)/);
  if (!m) return { data: {}, body: src };
  const data = {};
  let key = null, mode = null, buf = [];
  const flush = () => {
    if (key) data[key] = mode === 'list' ? (buf.length ? buf : '') : mode === 'plain' ? unquote(buf.join(' ')) : buf.join(mode === '|' ? '\n' : ' ').trim();
    key = null; mode = null; buf = [];
  };
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) {
      flush();
      const [, k, v] = kv;
      if (v === '') { key = k; mode = 'list'; }
      else if (/^[>|][-+]?$/.test(v)) { key = k; mode = v[0]; }
      else { key = k; mode = 'plain'; buf = [v]; } // plain scalars may run on over indented lines
      continue;
    }
    if (!key) continue;
    if (mode === 'plain') { if (/^\s+\S/.test(line)) buf.push(line.trim()); else flush(); continue; }
    const li = line.match(/^\s*-\s+(.*)$/);
    if (mode === 'list' && li) buf.push(unquote(li[1]));
    else if (line.trim()) { if (mode === 'list') mode = 'map'; buf.push(line.trim()); }
  }
  flush();
  return { data, body: src.slice(m[0].length) };
}
