// Tokenizer shared by the indexer, the router and the hub compiler.
const STOP = new Set(`a an the and or but if of to in on for with by from as at is are be been this that it its
use used using uses when whenever you your skill skills claude user users can will should not no do does any all into via
eg etc also only more most such than then there these those which who what how about over per vs your yours their them
they we our us i me my so just like get make made need needs want wants help helps one two new way ways work works
before after while within without across each every other own based e g g`.split(/\s+/));

const SUFFIXES = ['izations', 'ization', 'ations', 'ation', 'ings', 'ing', 'ies', 'ers', 'ed', 'es', 's'];

export function stem(t) {
  if (t.length <= 4) return t;
  for (const s of SUFFIXES) {
    if (t.endsWith(s) && t.length - s.length >= 4) return s === 'ies' ? t.slice(0, -3) + 'y' : t.slice(0, -s.length);
  }
  return t;
}

// Returns [stems, surfaceByStem]
export function tokenize(s, surface) {
  const out = [];
  const words = String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/);
  for (const w of words) {
    if (w.length < 2 || STOP.has(w) || /^\d+$/.test(w)) continue;
    const st = stem(w);
    out.push(st);
    if (surface) {
      const m = surface.get(st) || new Map();
      m.set(w, (m.get(w) || 0) + 1);
      surface.set(st, m);
    }
  }
  return out;
}

export const tokens = (s) => tokenize(s);

export function isLatin(s) {
  const letters = (String(s).match(/\p{L}/gu) || []).length;
  if (!letters) return true;
  const latin = (String(s).match(/[A-Za-zÀ-ɏ]/g) || []).length;
  return latin / letters > 0.8;
}

// text from third-party skill files goes into hub files and hook lines Claude reads. strip what could
// hide or restyle instructions there: control characters, zero-width and bidi marks, line breaks
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;
export function clean(s, max = 200) {
  const t = String(s || '').replace(HIDDEN, ' ').replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1) + '…' : t;
}
// a skill or hub name as it may appear in injected text: plain name characters only
export function safeName(s) { return String(s || '').replace(/[^\p{L}\p{N}._:@-]/gu, '').slice(0, 80) || '?'; }
// a path as it may appear in injected text: no line breaks, hidden marks or backticks
export function safePath(s) { return clean(s, 400).replace(/[`<>]/g, ''); }

export function firstSentence(s, max = 110) {
  const t = clean(s, 4000);
  const cut = t.search(/[.!?](\s|$)/);
  let f = cut > 20 ? t.slice(0, cut + 1) : t;
  if (f.length > max) f = f.slice(0, max - 1).replace(/\s+\S*$/, '') + '...';
  return f.replace(/\|/g, '/');
}

// the words of a long text with how often each comes up, as one short string ("auth 3 token 1"), so a
// cache of thousands of skills stays small. code blocks are left out, their words are about syntax
export const DEEP_WORDS = 900;
export function countWords(body, max = DEEP_WORDS) {
  const n = new Map();
  for (const t of tokenize(String(body || '').replace(/```[\s\S]*?```/g, ' ')).slice(0, max)) n.set(t, (n.get(t) || 0) + 1);
  return [...n].map(([t, c]) => t + ' ' + c).join(' ');
}
export function readCounts(s) {
  const p = s ? s.split(' ') : [], out = [];
  for (let i = 0; i < p.length; i += 2) out.push([p[i], +p[i + 1]]);
  return out;
}
