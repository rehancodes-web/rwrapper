// Tracked playbook runs. A hub's playbook is only text, so on its own nothing remembers which
// stage a project is on, nothing checks a stage was finished and nothing sends work back when a
// check fails. A flow keeps that state in <project>/.rwrapper/flow.json, and the prompt hook
// reads it so Claude is told the next stage on every prompt in that project.
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { SECTIONS } from './taxonomy.mjs';

export const FLOW_FILE = join('.rwrapper', 'flow.json');

// "3. **Direction**: pick one committed visual world ... Read `rantislop` (it calls `impeccable`)."
// The skills are the backticked names outside brackets, so tools a skill calls on its own don't count.
export function parsePlaybook(md) {
  const stages = [];
  for (const line of md.split(/\r?\n/)) {
    const m = line.match(/^(\d+)\.\s+\*\*(.+?)\*\*:?\s*(.*)$/);
    if (!m) continue;
    const text = m[3].replace(/\([^)]*\)/g, '');
    const skills = [...new Set([...text.matchAll(/`([a-z0-9][\w:.-]*)`/gi)].map((x) => x[1]))];
    const what = /^(Read|Run)\b/.test(m[3]) ? '' : m[3].split(/\.\s+Read\b|\.\s+Run\b/)[0].replace(/`/g, '').trim();
    stages.push({ n: Number(m[1]), name: m[2].trim(), what, skills, status: 'todo', runs: 0 });
  }
  return stages;
}

export function playbookPath(root, id) { return join(root, 'playbooks', id + '.md'); }
export function playbooks(root) {
  return SECTIONS.filter((s) => existsSync(playbookPath(root, s.id))).map((s) => ({ id: s.id, hub: s.hub }));
}

// walk up from the session folder, like git looks for .git, so a prompt in a subfolder still finds it
export function findFlow(start, depth = 8) {
  let dir = resolve(start || '.');
  for (let i = 0; i < depth; i++) {
    const f = join(dir, FLOW_FILE);
    if (existsSync(f)) return f;
    const up = dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  return null;
}

export const loadFlow = (file) => JSON.parse(readFileSync(file, 'utf8'));
function save(file, flow) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(flow, null, 2) + '\n'); }
const now = () => new Date().toISOString();
const log = (flow, op, n, note) => flow.history.push({ at: now(), op, n, ...(note ? { note } : {}) });

export function startFlow(root, dir, id = 'web', { force = false } = {}) {
  const sec = SECTIONS.find((s) => s.id === id);
  const pb = playbookPath(root, id);
  if (!sec || !existsSync(pb)) throw new Error(`no playbook "${id}". there is: ${playbooks(root).map((p) => p.id).join(', ') || 'none'}`);
  const file = join(resolve(dir), FLOW_FILE);
  if (existsSync(file) && !force) throw new Error(`a flow is already running here (${file}). use --force to start over`);
  const flow = { playbook: id, hub: sec.hub, started: now(), stages: parsePlaybook(readFileSync(pb, 'utf8')), history: [] };
  if (!flow.stages.length) throw new Error(`playbook "${id}" has no numbered stages`);
  flow.stages[0].status = 'doing';
  log(flow, 'start', 1);
  save(file, flow);
  return { file, flow };
}

export const current = (flow) => flow.stages.find((s) => s.status === 'doing') || flow.stages.find((s) => s.status === 'todo') || null;
const stage = (flow, n) => {
  const s = flow.stages.find((x) => x.n === Number(n));
  if (!s) throw new Error(`no stage ${n}. stages run 1 to ${flow.stages.length}`);
  return s;
};
function advance(flow) {
  for (const s of flow.stages) if (s.status === 'doing') s.status = 'todo';
  const next = flow.stages.find((s) => s.status === 'todo');
  if (next) next.status = 'doing';
  return next || null;
}

// done: the stage is finished. with no number, the stage in progress
export function markDone(file, n, note) {
  const flow = loadFlow(file);
  const s = n ? stage(flow, n) : current(flow);
  if (!s) throw new Error('every stage is already done. use redo to run part of it again');
  s.status = 'done'; s.runs++; if (note) s.note = note;
  log(flow, 'done', s.n, note);
  const next = advance(flow);
  save(file, flow);
  return { flow, done: s, next };
}

export function markSkip(file, n, note) {
  if (!note) throw new Error('say why with --note, so a later look at the flow knows');
  const flow = loadFlow(file);
  const s = n ? stage(flow, n) : current(flow);
  if (!s) throw new Error('nothing left to skip');
  s.status = 'skipped'; s.note = note;
  log(flow, 'skip', s.n, note);
  const next = advance(flow);
  save(file, flow);
  return { flow, skipped: s, next };
}

// back: a check (QA, review, accessibility...) found a problem that belongs to an earlier stage.
// That stage opens again, and so does the stage that found it, so the check runs again after the fix.
// Stages in between stay done unless they are named too.
export function sendBack(file, to, note) {
  if (!note) throw new Error('say what went wrong with --note');
  const flow = loadFlow(file);
  const target = stage(flow, to);
  const from = current(flow);
  if (from && from.n <= target.n) throw new Error(`stage ${target.n} hasn't been passed yet, so there is nothing to send back. the flow is on stage ${from.n}`);
  for (const s of flow.stages) if (s.status === 'doing') s.status = 'todo';
  target.status = 'doing'; target.reopened = (target.reopened || 0) + 1; target.note = note;
  if (from) from.status = 'todo';
  log(flow, 'back', target.n, `${from ? `from ${from.n}: ` : ''}${note}`);
  save(file, flow);
  return { flow, target, from };
}

// redo: a redesign or restyle. Stage n and every stage after it run again, because later stages
// (copy, QA, review, ship) were checked against the old version.
export function redo(file, n, note) {
  const flow = loadFlow(file);
  const from = stage(flow, n);
  for (const s of flow.stages) {
    if (s.n >= from.n) { s.status = 'todo'; delete s.note; }
    else if (s.status === 'doing') s.status = 'todo';
  }
  from.status = 'doing';
  log(flow, 'redo', from.n, note);
  save(file, flow);
  return { flow, from };
}

export function stopFlow(file) { rmSync(dirname(file), { recursive: true, force: true }); }

export function counts(flow) {
  const c = { done: 0, skipped: 0, todo: 0, total: flow.stages.length, reopened: 0 };
  for (const s of flow.stages) { if (s.status === 'done') c.done++; else if (s.status === 'skipped') c.skipped++; else c.todo++; if (s.reopened) c.reopened++; }
  return c;
}

// one line for the prompt hook. paths come from the router index when the skill is in it
export function flowText(flow, { paths = {}, cmd = 'rwrapper', routedHub = null } = {}) {
  const c = counts(flow);
  // a full node path is long, so name it once and use rw in the commands
  const rw = cmd === 'rwrapper' ? 'rwrapper' : 'rw', alias = rw === 'rw' ? ` (rw = ${cmd})` : '';
  const s = current(flow);
  if (!s) {
    // finished: only speak when the prompt is about this hub's kind of work, so other prompts stay quiet
    if (routedHub !== flow.hub) return null;
    return `[rwrapper] This project finished the ${flow.playbook} playbook (${c.done} of ${c.total} done${c.skipped ? `, ${c.skipped} skipped` : ''}). If this prompt is a redesign or restyle, run \`${rw} flow redo 3\` first so direction and every later stage run again; for a small fix, skip the flow.${alias}`;
  }
  const read = s.skills.length ? ' Read ' + s.skills.map((k) => (paths[k] ? `${k} → ${paths[k]}` : k)).join(', then ') + '.' : '';
  const back = s.reopened ? ` Sent back here: ${s.note}.` : '';
  return `[rwrapper] ${flow.playbook} flow in this project: stage ${s.n} of ${c.total}, ${s.name}${s.what ? ` (${s.what})` : ''}.${read}${back} ${c.done} done so far. When this stage is finished run \`${rw} flow done ${s.n}\`; if a check finds a problem that belongs to an earlier stage run \`${rw} flow back <stage> --note "what broke"\`.${alias}`;
}

export function statusLines(flow, file) {
  const mark = { done: '✓', skipped: '–', doing: '▸', todo: ' ' };
  const c = counts(flow);
  const out = [`${flow.playbook} flow (hub ${flow.hub}) · ${c.done} of ${c.total} done${c.skipped ? ` · ${c.skipped} skipped` : ''}${c.reopened ? ` · ${c.reopened} sent back at least once` : ''}`, `  ${file}`, ''];
  for (const s of flow.stages) {
    const extra = [s.skills.join(', '), s.runs > 1 ? `ran ${s.runs}×` : '', s.reopened ? `sent back ${s.reopened}×` : '', s.note ? `“${s.note}”` : ''].filter(Boolean).join(' · ');
    out.push(`  ${mark[s.status]} ${String(s.n).padStart(2)} ${s.name.padEnd(24)} ${extra}`);
  }
  return out;
}
