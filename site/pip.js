/* Pip, the sorter. The cabinet is the author's real 11 hubs; the chips are real `rwrapper route` output.
   A typed prompt gets a small in-browser guess from skill names only, and the slip says so. */
(() => {
  const RW = window.RW, DEMO = window.RW_DEMO || [];
  const $ = (s) => document.querySelector(s);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = $('#stage'), pip = $('#pip'), cab = $('#cabinet');
  if (!stage || !RW) return;
  const fmt = (n) => n.toLocaleString('en-US');

  /* skill -> [hub, section]; counts per hub */
  const where = new Map();
  RW.hubs.forEach((h, hi) => h.subs.forEach(([, list], si) => list.forEach((n) => where.set(n, [hi, si]))));
  const count = RW.hubs.map((h) => h.subs.reduce((n, s) => n + s[1].length, 0));

  /* ---------- the cabinet ---------- */
  const holes = RW.hubs.map((h, i) => {
    const d = document.createElement('div');
    d.className = 'hole';
    const stack = document.createElement('span'); stack.className = 'stack';
    const fill = Math.max(1, Math.min(4, Math.round(count[i] / 45)));
    for (let k = 0; k < fill; k++) { const e = document.createElement('i'); e.style.transform = `rotate(${((k * 37) % 9) - 4}deg)`; stack.append(e); }
    const name = document.createElement('b'); name.textContent = h.name;
    const n = document.createElement('small'); n.textContent = fmt(count[i]);
    d.append(stack, name, n);
    cab.append(d);
    return d;
  });

  /* ---------- Pip is alive: blink, look at the pointer, wave hello ---------- */
  const pupils = [...pip.querySelectorAll('.pip-pupil')];
  const base = pupils.map((p) => [+p.getAttribute('cx'), +p.getAttribute('cy')]);
  let lookAt = null;
  function look(x, y) {
    const r = pip.getBoundingClientRect();
    const sx = 240 / r.width;
    pupils.forEach((p, i) => {
      const ex = r.left + base[i][0] / sx, ey = r.top + base[i][1] / sx;
      const a = Math.atan2(y - ey, x - ex), d = Math.min(5, Math.hypot(x - ex, y - ey) / 40);
      p.setAttribute('cx', (base[i][0] + Math.cos(a) * d).toFixed(1));
      p.setAttribute('cy', (base[i][1] + Math.sin(a) * d).toFixed(1));
    });
  }
  if (!reduce) {
    addEventListener('pointermove', (e) => { if (!lookAt) look(e.clientX, e.clientY); }, { passive: true });
    const blink = () => { pip.classList.add('blink'); setTimeout(() => pip.classList.remove('blink'), 140); setTimeout(blink, 2600 + Math.random() * 3200); };
    setTimeout(blink, 1800);
    pip.classList.add('hello');
    setTimeout(() => pip.classList.remove('hello'), 1700);
  }

  /* ---------- a guess for typed prompts: skill names only ---------- */
  const STOP = new Set('the a an and or to for of in on with my me i is it this that make add fix get set up new use using can how do want need please into from by at be are as so some'.split(' '));
  const toks = (s) => s.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 1 && !STOP.has(t));
  // a token matches a word when they share a 4+ letter start (voiceover ~ voice, tests ~ testing)
  const hit = (t, ws) => ws.some((w) => w === t || (t.length > 3 && w.length > 3 && (t.startsWith(w.slice(0, 4)) && w.startsWith(t.slice(0, 4)) || t.startsWith(w) || w.startsWith(t))));
  const sections = [];
  RW.hubs.forEach((h, hi) => h.subs.forEach(([label, list], si) => sections.push({ hi, si, words: toks(label), list })));
  const canonical = new Set(RW.all.filter((x) => x[2]).map((x) => x[0]));
  function guess(q) {
    const qt = toks(q);
    if (!qt.length) return null;
    const scored = [];
    for (const s of sections) {
      const lab = qt.filter((t) => hit(t, s.words)).length * 2;
      for (const n of s.list) {
        if (!canonical.has(n)) continue;
        const ws = toks(n.replace(/^ecc-|-d+$/g, ''));
        const nm = qt.filter((t) => hit(t, ws)).length * 2;
        if (!lab && !nm) continue;
        // short r-names are the merged skills, the ones the real router prefers too
        scored.push([n, lab + nm - ws.length * 0.08 + (/^r[a-z]+$/.test(n) ? 0.5 : 0) - (n.startsWith('ecc-') ? 0.2 : 0)]);
      }
    }
    scored.sort((x, y) => y[1] - x[1]);
    if (!scored.length || scored[0][1] < 1.9) return null;
    return { hits: scored.slice(0, 2).map(([n, s]) => [n, +s.toFixed(2)]), toy: true };
  }

  /* ---------- the sort ---------- */
  const slip = $('#slip'), letter = $('#letter');
  let busy = false, queued = null; // a prompt sent mid-animation runs right after, not dropped
  function render(q, res) {
    slip.hidden = false;
    slip.innerHTML = '';
    const head = document.createElement('p'); head.className = 'slip-q'; head.textContent = q;
    slip.append(head);
    if (!res) {
      const p = document.createElement('p'); p.className = 'slip-none';
      p.textContent = 'no clear match, so Pip keeps quiet. the real hook does the same on weak matches instead of guessing';
      slip.append(p, stamp('NO MATCH', 'off'));
      return;
    }
    const [hi, si] = where.get(res.hits[0][0]);
    const path = document.createElement('ol'); path.className = 'slip-path';
    for (const t of ['rwrapper', RW.hubs[hi].name, RW.hubs[hi].subs[si][0], res.hits[0][0]]) { const li = document.createElement('li'); li.textContent = t; path.append(li); }
    const hook = document.createElement('p'); hook.className = 'slip-hook';
    hook.append('[rwrapper] Likely skill for this task: ');
    const b = document.createElement('b'); b.textContent = res.hits[0][0]; hook.append(b);
    hook.append(` (hub ${RW.hubs[hi].name}). Read its SKILL.md and follow it if it fits.`);
    if (res.hits[1]) hook.append(` Close second: ${res.hits[1][0]}`);
    const src = document.createElement('p'); src.className = 'slip-src';
    src.textContent = res.toy ? 'a guess made in your browser from skill names alone. the real router also reads every description' : 'real rwrapper route output on the author\'s library';
    slip.append(path, hook, src, stamp(res.toy ? 'GUESS' : 'ROUTED', res.toy ? 'toy' : 'real'));
    return hi;
  }
  function stamp(text, kind) { const s = document.createElement('span'); s.className = 'stamp ' + kind; s.textContent = text; return s; }

  function sort(q, res) {
    if (busy) { queued = [q, res]; return; }
    const hi = res ? where.get(res.hits[0][0])?.[0] : null;
    holes.forEach((h) => h.classList.remove('lit'));
    if (reduce || hi == null) { render(q, res); if (hi != null) holes[hi].classList.add('lit'); pip.classList.toggle('shrug', hi == null); if (hi == null && !reduce) setTimeout(() => pip.classList.remove('shrug'), 1200); return; }
    busy = true;
    pip.classList.remove('shrug');
    const hr = holes[hi].getBoundingClientRect(), pr = pip.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    // Pip turns to the hole: lean and look
    lookAt = true;
    look(hr.left + hr.width / 2, hr.top + hr.height / 2);
    const lean = Math.max(-14, Math.min(14, (hr.left + hr.width / 2 - (pr.left + pr.width / 2)) / 18));
    pip.style.setProperty('--lean', lean + 'deg');
    pip.classList.add('reach');
    holes[hi].classList.add('lit');
    // a letter jumps out of the hole and drops toward the slip
    letter.style.left = (hr.left - sr.left + hr.width / 2 - 22) + 'px';
    letter.style.top = (hr.top - sr.top + hr.height / 2 - 14) + 'px';
    const fall = Math.max(160, sr.bottom - hr.top + 40);
    const a = letter.animate([
      { transform: 'translate(0,0) rotate(0) scale(.6)', opacity: 0 },
      { transform: 'translate(0,-34px) rotate(-12deg) scale(1)', opacity: 1, offset: 0.25 },
      { transform: `translate(${-hr.left + sr.left + 40}px, ${fall}px) rotate(20deg) scale(.9)`, opacity: 0 },
    ], { duration: 900, delay: 260, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'both' });
    a.onfinish = () => {
      render(q, res);
      pip.classList.remove('reach');
      pip.classList.add('happy');
      setTimeout(() => { pip.classList.remove('happy'); lookAt = null; busy = false; if (queued) { const [nq, nr] = queued; queued = null; sort(nq, nr); } }, 900);
    };
  }

  /* chips: the real prompts */
  const chips = $('#chips');
  DEMO.forEach((d) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = d.p;
    b.addEventListener('click', () => { $('#ask-in').value = d.p; sort(d.p, { hits: d.hits }); });
    chips.append(b);
  });
  $('#ask').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = $('#ask-in').value.trim();
    if (!q) { $('#ask-in').focus(); return; }
    const real = DEMO.find((d) => d.p === q.toLowerCase());
    sort(q, real ? { hits: real.hits } : guess(q));
  });

  /* Pip shows up again further down: buried by the listing, waving at install, waiting in the footer */
  function cameo(cls) {
    const c = pip.cloneNode(true);
    c.removeAttribute('id'); c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    c.removeAttribute('role'); c.removeAttribute('aria-label'); c.setAttribute('aria-hidden', 'true');
    c.setAttribute('class', 'pip ' + cls);
    return c;
  }
  const wall = document.querySelector('#wall');
  if (wall) {
    const w = cameo('pip-wall swamped');
    wall.after(w);
    // 1,985 names land on Pip's head; 11 hubs and Pip is fine again
    new MutationObserver(() => w.classList.toggle('swamped', wall.dataset.view !== 'hubs')).observe(wall, { attributes: true, attributeFilter: ['data-view'] });
  }
  const inst = document.querySelector('#install .wrap');
  if (inst) {
    const w = cameo('pip-install');
    inst.prepend(w);
    if (!reduce) new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { w.classList.add('hello'); o.disconnect(); setTimeout(() => w.classList.remove('hello'), 1800); } }), { threshold: 0.6 }).observe(w);
  }
  const foot = document.querySelector('.foot-in');
  if (foot) foot.prepend(cameo('pip-mini'));
})();
