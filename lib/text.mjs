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

export function firstSentence(s, max = 110) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  const cut = t.search(/[.!?](\s|$)/);
  let f = cut > 20 ? t.slice(0, cut + 1) : t;
  if (f.length > max) f = f.slice(0, max - 1).replace(/\s+\S*$/, '') + '...';
  return f.replace(/\|/g, '/');
}
