// Library-wide skill lint and listing budget. Everything comes from the scan, no model calls.
// Guidance behind the rules: skill bodies past ~2,500 tokens cost context every time they load
// (Microsoft, "Stop skillmaxxing", Jun 2026), descriptions are cut at 1,536 chars in the listing,
// and descriptions that say when to use the skill trigger more often (Anthropic's own tests).
import { existsSync, readFileSync } from 'node:fs';

const DIRECTIVE = /\b(use (this|it|when|for|whenever|to)|when (the user|you|asked|working|building|writing)|trigger|invoke|load (this|it|before)|whenever)\b/i;
const tok = (chars) => Math.round(chars / 4);

export const RULES = {
  big: { max: 2500, text: 'body over 2,500 tokens, it all loads into context when used. move detail into reference files' },
  cut: { text: 'description over 1,536 chars, the listing cuts the rest' },
  none: { text: 'no description, the model only sees the name' },
  short: { min: 60, text: 'description under 60 chars, too little to route on' },
  vague: { text: 'description never says when to use it ("use when ...")' },
};

export function lintSkills(leaves) {
  const out = [];
  for (const r of leaves) {
    if (r.flags?.dmi) continue; // never auto-invoked, so listing rules don't apply
    const issues = [];
    const body = tok(r.bodyLen ?? r.size ?? 0);
    if (body > RULES.big.max) issues.push('big');
    const dl = r.descLen ?? r.desc.length;
    if (!dl) issues.push('none');
    else {
      if (dl > 1536) issues.push('cut');
      if (dl < RULES.short.min) issues.push('short');
      if (!DIRECTIVE.test(r.desc)) issues.push('vague');
    }
    if (issues.length) out.push({ n: r.name, file: r.file, body, desc: dl, issues });
  }
  return out;
}

// Claude Code gives the skill listing a share of the context window (skillListingBudgetFraction,
// about 1% by default). Shown for both window sizes since it depends on the model in use.
export function budget(settingsFile, listingTokens) {
  let fraction = 0.01, set = false;
  try {
    const s = existsSync(settingsFile) ? JSON.parse(readFileSync(settingsFile, 'utf8').replace(/^﻿/, '')) : {};
    if (typeof s.skillListingBudgetFraction === 'number') { fraction = s.skillListingBudgetFraction; set = true; }
  } catch {}
  const windows = [200000, 1000000].map((w) => ({ window: w, budget: Math.round(w * fraction), fits: listingTokens <= w * fraction }));
  return { fraction, set, listingTokens, windows };
}
