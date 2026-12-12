import { existsSync } from 'node:fs';
import { safePath } from './text.mjs';

// A role can cross taxonomy boundaries. Only resolve against searchable leaves.
const roles = {
  UX: ['ui-ux-pro-max', 'ux-researcher-designer'],
  'Visual direction': ['rantislop', 'impeccable', 'taste-skill', 'frontend-design-direction'],
  'UI system': ['rdesignsystem', 'rtypography', 'ui-styling'],
  Copy: ['rcopy', 'rhumanize', 'avoid-ai-writing'],
  Frontend: ['rfrontend', 'responsive-design'],
  Forms: ['form-validation-architect'],
  Motion: ['rmotion'],
  Accessibility: ['raccessibility', 'a11y-audit', 'accessibility-compliance'],
  Safety: ['rsecurity'],
  Privacy: ['rlegal'],
  Performance: ['rperformance'],
  Search: ['rseo', 'rmetadata'],
  QA: ['rwebqa', 'webapp-testing'],
};

function resolveRoles(docs, selected) {
  const byName = new Map(docs.map((d) => [d.n, d]));
  const groups = [];
  for (const [role, names] of Object.entries(roles)) {
    if (selected && !selected.has(role)) continue;
    const skills = names.map((n) => byName.get(n)).filter((d) => d && existsSync(d.p));
    if (skills.length) groups.push([role, skills]);
  }
  return groups;
}

export function webPlan(prompt, docs) {
  const web = /\b(website|web site|site|web app|webapp|landing page|homepage|home page|dashboard|frontend|front.end|webdev|ui|ux|interface)\b/i.test(prompt);
  const unslop = /\b(unslop|de-?slop|anti[- ]?ai|anti[- ]?slop|ai[- ]?(slop|generated)|less generic|humanize)\b/i.test(prompt);
  const copy = /\b(copy|copywriting|wording|prose|article|writing|headline|text)\b/i.test(prompt);
  const visual = /\b(design|layout|visuals?|ui|ux|interface|styles?)\b/i.test(prompt);
  const full = /\b(build|create|make|develop|design|redesign|rebuild|implement|code)\b(?:\s+(?!(?:for|from|on|of|to|about|in|the existing)\b)[\w-]+){0,6}\s+(?:website|web site|site|web app|webapp|landing page|homepage|home page|dashboard)\b/i.test(prompt)
    && !/\b(only|don't|do not|explain|how to)\b/i.test(prompt);
  if (!web && !(unslop && (visual || copy))) return [];
  const selected = new Set();
  if (full || (unslop && (visual || !copy)) || (web && visual && /\b(redesign|improve|restyle|polish)\b/i.test(prompt))) {
    for (const role of ['UX', 'Visual direction', 'UI system', 'Accessibility', 'QA']) selected.add(role);
  }
  if (full) {
    for (const role of ['Frontend', 'Safety', 'Performance']) selected.add(role);
    if (/\b(website|landing page|homepage|home page)\b/i.test(prompt)) selected.add('Copy');
  }
  if (copy) selected.add('Copy');
  if (web) {
    if (/\b(forms?|signup|sign.up|login|checkout)\b/i.test(prompt)) selected.add('Forms');
    if (/\b(security|safety|auth|login|checkout|forms?)\b/i.test(prompt)) selected.add('Safety');
    if (/\b(cookies?|privacy|analytics|consent)\b/i.test(prompt)) selected.add('Privacy');
    if (/\b(animations?|animated|motion|transitions?)\b/i.test(prompt) && !/\b(no|without|avoid) (animations?|motion)\b/i.test(prompt)) selected.add('Motion');
    if (/\b(seo|metadata|sitemap)\b/i.test(prompt)) selected.add('Search');
    if (/\b(a11y|accessibility|contrast|wcag)\b/i.test(prompt)) selected.add('Accessibility');
  }
  return selected.size ? resolveRoles(docs, selected) : [];
}

export function webGuide(docs) {
  const groups = resolveRoles(docs);
  if (!groups.length) return '';
  return [
    '---', 'name: rwrapper-webdev',
    'description: Build or redesign websites, web apps, dashboards and landing pages. Coordinate UI, UX, accessibility, safety and QA. Unslop generic AI visuals and humanize web copy.',
    '---', '# rwrapper → webdev', '',
    'Read and apply the listed skills for each relevant stage as you reach it. For a full build cover UX, visual direction, UI system, frontend, accessibility, safety, performance and QA. Include copy for marketing pages. Use the other stages when requested or required by the feature. Keep focused changes limited to the requested scope.',
    'For visual work, review the rendered result again with the visual direction skills. Fix generic AI styling and check mobile and desktop layouts. For writing, use the copy skills to remove formulaic language while preserving facts.',
    ...groups.flatMap(([role, skills]) => ['', '## ' + role, ...skills.map((d) => '- ' + d.n + ' → ' + safePath(d.p))]),
    '',
  ].join('\n');
}
