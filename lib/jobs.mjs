import { existsSync } from 'node:fs';
import { safeName, safePath } from './text.mjs';
import { webPlan } from './webdev.mjs';

// Each cue adds a stage, not a winner. A deliverable can require several hubs.
// Skill names are resolved against the final index, after preferences and quarantine.
const stages = [
  [/\b(literature review|research papers|systematic review)\b/i, 'Literature', 'literature-review', 'citation-management'],
  [/\b(market research|research the market|competitor analysis|competitive landscape)\b/i, 'Market', 'market-research', 'competitive-landscape'],
  [/\b(edit|trim|cut|assemble|produce)\b.{0,45}\b(video|footage|clips?)\b/i, 'Editing', 'video-edit', 'ffmpeg'],
  [/\b(captions?|subtitles?)\b/i, 'Captions', 'captions-overlay'],
  [/\b(video translation|translate (this |a |the )?video)\b/i, 'Localization', 'video-translate'],
  [/\b(incident response|security incident|incident triage)\b/i, 'Response', 'incident-response', 'incident-runbook-templates'],
  [/\b(security requirements|security review|secure coding)\b/i, 'Security review', 'security-requirement-extraction', 'rsecurity'],
  [/\bmcp (server|tools?)\b/i, 'MCP', 'mcp-server-builder', 'rea-tool-design'],
  [/\b(rag pipeline|retrieval.augmented generation|rag system)\b/i, 'Retrieval', 'rag-architect', 'rag-implementation'],
  [/\b(agent evals?|evaluate (my |an |the )?agent|eval harness|agent evaluation)\b/i, 'Evaluation', 'agent-eval', 'eval-harness'],
  [/\b(product launch|launch plan|go.to.market)\b/i, 'Launch', 'launch', 'content-engine'],
  [/\b(cold email|email campaign|email sequence)\b/i, 'Email', 'cold-email', 'emails'],
  [/\b(ad creative|advertising campaign|paid ads)\b/i, 'Advertising', 'ads', 'ad-creative'],
  [/\b(rest(?:ful)? api|api design|design (an? |the )?api)\b/i, 'API', 'api-design', 'api-design-principles'],
  [/\b(code review|review (this |the |my )?(code|pull request|pr))\b/i, 'Review', 'rcodereview', 'code-reviewer'],
  [/\b(unit tests?|integration tests?|test.driven development|test coverage)\b/i, 'Tests', 'tdd', 'coverage'],
  [/\b(software architecture|system design|architecture decision)\b/i, 'Architecture', 'architecture-patterns', 'architecture-decision-records'],
  [/\bpostgres(?:ql)?\b/i, 'Database', 'postgres-patterns'],
  [/\b(database migration|schema migration|migrate (a |the )?(postgres(?:ql)?|database))\b/i, 'Migration', 'database-migrations'],
  [/\b(excel|xlsx|spreadsheet|workbook)\b/i, 'Spreadsheet', 'xlsx'],
  [/\b(clean|deduplicate|normalize)\b.{0,45}\b(excel|spreadsheet|workbook|xlsx)\b/i, 'Cleaning', 'data-cleaning-for-excel'],
  [/\b(statistical analysis|hypothesis test)\b/i, 'Statistics', 'statistical-analysis'],
  [/\b(data visualization|plot the data|visualize the data)\b/i, 'Charts', 'matplotlib', 'seaborn'],
  [/\b(context (budget|window|compression)|reduce token usage|token budget)\b/i, 'Context', 'context-budget', 'context-engineering'],
  [/\b(agent|token|llm|inference) costs?\b/i, 'Cost', 'agent-cost-report', 'cost-tracking'],
  [/\b(code tour|codebase tour|walk me through (the |this )?codebase)\b/i, 'Orientation', 'code-tour'],
  [/\b(timeline report|chronological report)\b/i, 'Timeline', 'timeline-report'],
  [/\b(skill inventory|audit (my |the )?skills|skill stocktake)\b/i, 'Inventory', 'skill-stocktake', 'skill-comply'],
  [/\b(brainstorm|brainstorming|refine (an? |this )?idea)\b/i, 'Ideation', 'brainstorming', 'idea-refine'],
  [/\b(project plan|plan (the |a |my )?(next )?(milestone|phase|sprint)|implementation plan)\b/i, 'Planning', 'gsd-plan-phase', 'gsd-plan-review-convergence'],
  [/\b(verify (the |this )?(phase|milestone|implementation)|acceptance criteria)\b/i, 'Verification', 'gsd-verify-work'],
  [/\b(powerpoint|pptx|slide deck|presentation slides|pitch deck)\b/i, 'Slides', 'pptx', 'pptx-deck-context'],
  [/\b(docx|word document)\b/i, 'Word', 'docx'],
  [/\b(pdf|pdfs)\b/i, 'PDF', 'pdf'],
  [/\b(architecture diagram|flowchart|sequence diagram)\b/i, 'Diagram', 'diagram', 'diagram-design'],
  [/\b(investor (deck|pitch|materials)|pitch deck|fundraising deck)\b/i, 'Investors', 'investor-materials', 'market-sizing-analysis'],
  [/\b(financial model(?:ing)?|startup projections)\b/i, 'Forecast', 'startup-financial-modeling'],
  [/\b(dockerfile|docker compose|dockerize|containerize)\b/i, 'Containers', 'docker-patterns'],
  [/\b(kubernetes|k8s)\b/i, 'Orchestration', 'kubernetes-patterns'],
  [/\b(terraform|infrastructure as code)\b/i, 'Infrastructure', 'terraform-patterns', 'terraform-module-library'],
  [/\b(ci.cd|github actions|deployment pipeline)\b/i, 'Delivery', 'ci-cd-pipeline-builder', 'deployment-pipeline-design'],
  [/\b(destructive commands?|destructive operations?|safety guardrails|unsafe shell commands?)\b/i, 'Operational safety', 'careful', 'safety-guard'],
];

// Publish the same combinations in the hub catalogs used without a prompt hook.
export function stageGuide(leaves, section) {
  const available = new Map(leaves.map((r) => [r.name, r]));
  const rows = [];
  for (const [, role, ...names] of stages) {
    const skills = names.map((name) => available.get(name)).filter((r) => r && !r.slashOnly);
    if (skills.length < 2 || !skills.some((r) => r.section === section)) continue;
    rows.push('- **' + role + '** ' + skills.map((r) => safeName(r.name) + ' → ' + safePath(r.file.replaceAll('\\', '/'))).join(', '));
  }
  return rows.length ? ['## Related skills by task', 'For each requested stage, read and apply the matching skills together. Skip duplicate work and respect exclusions.', ...rows, ''] : [];
}

export function jobContext(prompt, rt, rank) {
  const byName = new Map(rt.docs.map((d) => [d.n, d]));
  const seen = new Set();
  const lines = [];
  function add(role, docs) {
    const paths = [];
    for (const d of docs) {
      if (!d || seen.has(d.p) || !existsSync(d.p)) continue;
      seen.add(d.p);
      paths.push(safePath(d.p));
    }
    if (paths.length) lines.push(role + ': ' + paths.join(', '));
  }

  const parts = prompt.split(/[,;\n]|\b(?:and then|then|and|also|plus|but)\b/i, 32);
  const exclusions = /\b(?:without(?!\s+downtime)|skip|avoid|do not|don't|exclude|no)\b/i;
  const active = parts.map((part) => part.split(exclusions, 1)[0].trim()).filter(Boolean);
  const groups = webPlan(active.join(' '), rt.docs);
  for (const [role, docs] of groups) add('webdev → ' + role, docs);
  for (const part of active) {
    const matchedHubs = new Set();
    for (const [cue, role, ...names] of stages) {
      if (!cue.test(part)) continue;
      const docs = names.map((n) => byName.get(n)).filter(Boolean);
      for (const d of docs) matchedHubs.add(d.h);
      if (docs.length) add(safeName(docs[0].h) + ' → ' + role, docs);
    }
    // Preserve specific matches within a broader stage, e.g. zero-downtime
    // migrations within PostgreSQL. Other clauses can introduce new hubs.
    if (groups.length && webPlan(part, rt.docs).length) continue;
    const result = rank(part);
    if (!result?.confident) continue;
    const top = result.hits[0];
    if (!matchedHubs.size || matchedHubs.has(top.h)) add(safeName(top.h), [top]);
  }
  if (!lines.length && active.length > 1) {
    const result = rank(active.join(' '));
    if (result?.confident) add(safeName(result.hits[0].h), [result.hits[0]]);
  }
  if (!lines.length) return '';
  if (groups.some(([role]) => role === 'Visual direction')) lines.push('Repeat the anti-slop review on the rendered interface and fix generic styling.');
  return ['[rwrapper] Read and apply each relevant SKILL.md at its stage. Respect the requested scope and exclusions.', ...lines].join('\n');
}
