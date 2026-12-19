// `rwrapper find "<words>" "<other words>"`: search the library with several wordings at once. The
// prompt hook only has the words the user typed. Claude knows that "the bouncy thing" is an overshoot
// easing, so it can ask again in the words a skill author would use, and that is something no word
// matcher can do. Results are merged by rank, so a skill two wordings agree on comes first.
import { readFileSync } from 'node:fs';
import { poolFor } from './route.mjs';
import { rank } from './rank.mjs';
import { parseFrontmatter } from './frontmatter.mjs';
import { firstSentence, safeName, safePath } from './text.mjs';

export function findSkills(wordings, rt, k = 8) {
  const sum = new Map();
  for (const w of wordings) rank(poolFor(w, rt).pool).slice(0, 30).forEach((h, i) => {
    const e = sum.get(h.n) || { h, v: 0 };
    e.v += 1 / (i + 5);
    sum.set(h.n, e);
  });
  return [...sum.values()].sort((a, b) => b.v - a.v).slice(0, k).map((e) => e.h);
}

export function findText(wordings, rt, k) {
  const hits = findSkills(wordings, rt, k);
  if (!hits.length) return 'no match. each wording needs at least two words the library knows';
  return hits.map((h) => {
    let gist = '';
    try { gist = firstSentence(parseFrontmatter(readFileSync(h.p, 'utf8')).data.description || '', 140); } catch { /* moved since the build */ }
    return `- ${safeName(h.n)} [${safeName(h.h)}]: ${gist.replace(/[`*\p{C}]/gu, ' ')} → ${safePath(h.p)}`;
  }).join('\n');
}

export const findNote = (cmd, skills) => `[rwrapper] ${skills} skills are installed and the listing only shows hubs. When a task could use one and nothing named fits, search in your own words, two or three wordings a skill author would use: ${cmd} find "<wording>" "<another>". Then Read the file it points to.`;
