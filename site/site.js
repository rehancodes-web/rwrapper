/* rwrapper site. data.js (window.RW) is the author's real tree from ~/.claude/rwrapper/graph.json */
(() => {
  const RW = window.RW;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const fmt = (n) => n.toLocaleString('en-US');

  /* header rule once the page scrolls */
  const top = $('.top');
  addEventListener('scroll', () => top.classList.toggle('scrolled', scrollY > 8), { passive: true });

  /* ---------- the tangle: one messy line that comes out as 11 branches, drawn when seen ---------- */
  const tg = document.getElementById('tangle');
  if (tg) {
    const NS = 'http://www.w3.org/2000/svg';
    let s2 = 21; const r2 = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647;
    // a wobbly line in, then loops around a knot centred at (430,150)
    let d = 'M10 170 C 90 120, 150 220, 230 160 S 330 120, 380 150';
    let px = 380, py = 150;
    for (let i = 0; i < 16; i++) {
      const a = r2() * Math.PI * 2, rad = 30 + r2() * 46;
      const x = 430 + Math.cos(a) * rad, y = 150 + Math.sin(a) * rad * 0.8;
      const c1x = px + (r2() - 0.5) * 120, c1y = py + (r2() - 0.5) * 120, c2x = x + (r2() - 0.5) * 120, c2y = y + (r2() - 0.5) * 120;
      d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`;
      px = x; py = y;
    }
    d += ` C ${px + 40} ${py}, 520 150, 560 150`;
    const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
    const knot = mk('path', { d, class: 'tg-line' }); tg.append(knot);
    RW.hubs.forEach((h, i) => {
      const y = 22 + i * (256 / 10);
      const br = mk('path', { d: `M560 150 C 640 150, 660 ${y}, 760 ${y} L 860 ${y}`, class: 'tg-line tg-br' });
      br.style.transitionDelay = (1.1 + i * 0.05) + 's';
      const t = mk('text', { x: 872, y: y + 4, class: 'tg-t' }); t.textContent = h.name;
      t.style.transitionDelay = (1.6 + i * 0.05) + 's';
      tg.append(br, t);
    });
    tg.querySelectorAll('.tg-line').forEach((p) => { const len = p.getTotalLength(); p.style.strokeDasharray = len; p.style.strokeDashoffset = reduce ? 0 : len; });
    new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { tg.classList.add('drawn'); tg.querySelectorAll('.tg-line').forEach((p) => (p.style.strokeDashoffset = 0)); o.disconnect(); } }, { threshold: 0.4 }).observe(tg);
  }

  /* ---------- bars grow once when seen ---------- */
  const grow = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) {
      e.target.querySelectorAll('[data-w]').forEach((i) => { i.style.width = i.dataset.w + '%'; });
      grow.unobserve(e.target);
    }
  }, { threshold: 0.35 });
  document.querySelectorAll('[data-grow]').forEach((el) => grow.observe(el));

  /* ---------- tree explorer ---------- */
  const where = new Map(); // skill -> [hub index, sub index]
  RW.hubs.forEach((h, hi) => h.subs.forEach((s, si) => s[1].forEach((n) => where.set(n, [hi, si]))));
  const hubsEl = $('#hubs'), panel = $('#panel');
  const open = new Set(); // "hub:sub" expanded
  let current = 0, hits = new Map();

  RW.hubs.forEach((h, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'tab'); b.id = 'hub-' + i;
    b.setAttribute('aria-controls', 'panel');
    const count = h.subs.reduce((n, s) => n + s[1].length, 0);
    b.innerHTML = '<span class="nm"><span class="dot" aria-hidden="true"></span></span><span class="ct"></span>';
    b.querySelector('.nm').append(h.name);
    b.querySelector('.ct').textContent = fmt(count);
    b.addEventListener('click', () => select(i));
    hubsEl.append(b);
  });
  const tabs = [...hubsEl.children];
  hubsEl.addEventListener('keydown', (e) => {
    const k = e.key, i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    let n = null;
    if (k === 'ArrowDown' || k === 'ArrowRight') n = (i + 1) % tabs.length;
    if (k === 'ArrowUp' || k === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
    if (k === 'Home') n = 0;
    if (k === 'End') n = tabs.length - 1;
    if (n !== null) { e.preventDefault(); select(n); tabs[n].focus(); }
  });

  function select(i) {
    current = i;
    tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(j === i)); t.tabIndex = j === i ? 0 : -1; });
    panel.setAttribute('aria-labelledby', 'hub-' + i);
    render();
    panel.scrollTop = 0;
  }

  function render() {
    const h = RW.hubs[current];
    panel.textContent = '';
    const h3 = document.createElement('h3'); h3.textContent = h.name;
    const what = document.createElement('p'); what.className = 'what'; what.textContent = h.what;
    const subs = document.createElement('div'); subs.className = 'subs';
    const order = h.subs.map((s, si) => si).sort((a, b) => hasHit(h.subs[b][1]) - hasHit(h.subs[a][1]));
    order.forEach((si) => {
      const [label, list] = h.subs[si];
      const key = current + ':' + si, full = open.has(key);
      const row = document.createElement('div'); row.className = 'sub';
      const head = document.createElement('div'); head.className = 'sub-h';
      const l = document.createElement('span'); l.textContent = label;
      const c = document.createElement('span'); c.className = 'ct'; c.textContent = fmt(list.length);
      head.append(l, c);
      const chips = document.createElement('div'); chips.className = 'chips';
      // hits first so a routed skill is always on screen
      const ordered = [...list].sort((a, b) => (hits.has(b) ? hits.get(b).s : -1) - (hits.has(a) ? hits.get(a).s : -1));
      const shown = full ? ordered : ordered.slice(0, 8);
      for (const n of shown) {
        const chip = document.createElement('span'); chip.className = 'chip';
        chip.textContent = n;
        if (hits.has(n)) {
          chip.classList.add('hit'); if (hits.get(n).first) chip.classList.add('first');
          const sc = document.createElement('span'); sc.className = 'sc'; sc.textContent = hits.get(n).s.toFixed(1);
          chip.append(sc);
        }
        chips.append(chip);
      }
      if (list.length > 8) {
        const more = document.createElement('button'); more.type = 'button'; more.className = 'more'; more.dataset.sub = si;
        more.setAttribute('aria-expanded', String(full));
        more.textContent = full ? 'show fewer' : '+' + fmt(list.length - 8) + ' more';
        more.addEventListener('click', () => { full ? open.delete(key) : open.add(key); render(); panel.querySelector('[data-sub="' + si + '"]')?.focus(); });
        chips.append(more);
      }
      row.append(head, chips); subs.append(row);
    });
    panel.append(h3, what, subs);
  }
  function hasHit(list) { return list.some((n) => hits.has(n)) ? 1 : 0; }

  /* real `rwrapper route` output on the author's library */
  const DEMO = [
    { p: 'add schema markup and fix the sitemap so google indexes my pages', hits: [['rseo', 28.18], ['ecc-seo-2', 25.72], ['ads', 9.98]] },
    { p: 'animate the hero on scroll with gsap', hits: [['rmotion', 27.64], ['svg-character-animation', 13.15], ['gsap-utils', 11.35]] },
    { p: 'make a pitch deck for investors', hits: [['investor-materials', 21.32], ['bmad-founder-agent-advisor', 17.8], ['pptx', 12.72]] },
    { p: 'write a cold email sequence for a b2b saas', hits: [['prospecting', 22.22], ['cold-email', 19.96], ['emails', 17.92]] },
    { p: 'my docker container keeps restarting, write a healthcheck', hits: [['docker-patterns', 16.77], ['ecc-docker-patterns-5', 15.62], ['homelab-pihole-dns', 8.43]] },
    { p: 'cut my token usage, the context fills up too fast', hits: [['rtokens', 11.31], ['headroom', 10.76], ['token-card', 10.13]] },
  ];
  window.RW_DEMO = DEMO;
  const promptsEl = $('#prompts'), hook = $('#hook');
  DEMO.forEach((d, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = d.p;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => route(i));
    promptsEl.append(b);
  });
  function route(i) {
    const d = DEMO[i];
    [...promptsEl.children].forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    hits = new Map(d.hits.map(([n, s], k) => [n, { s, first: k === 0 }]));
    const [hi, si] = where.get(d.hits[0][0]) || [0, 0];
    open.clear(); open.add(hi + ':' + si);
    const hubName = RW.hubs[hi].name;
    hook.innerHTML = '';
    hook.append('[rwrapper] Likely skill for this task: ');
    const b1 = document.createElement('b'); b1.textContent = d.hits[0][0]; hook.append(b1);
    hook.append(` (hub ${hubName}). Read its SKILL.md and follow it if it fits. Close second: ${d.hits[1][0]}`);
    select(hi);
  }

  let started = false;
  new IntersectionObserver((es, o) => {
    if (es[0].isIntersecting && !started) { started = true; route(0); o.disconnect(); }
  }, { threshold: 0.2 }).observe($('#tree'));
  select(0);

  /* ---------- how this page was built: the route the rwebsite hub gave ---------- */
  const STEPS = [
    ['rdiscovery', 'brief written from the repo, nothing left to ask'],
    ['rbrand', 'positioning, voice from the README, story order'],
    ['rantislop', 'real names instead of particles, light hero, no cream'],
    ['rdesignsystem + rtypography', '10 tokens checked for AA, Mona Sans, scale 1.333'],
    ['rcopy', 'only real numbers, no testimonials since none exist'],
    ['rfrontend', 'plain HTML, CSS and JS for one page'],
    ['rimagery', 'the real tree as live HTML, no stock images'],
    ['rmotion', 'one 2.3s hero moment, end state under reduced motion'],
    ['raccessibility', 'skip link, tabs pattern, AA contrast'],
    ['rperformance', 'no framework, one data file, no layout shift'],
    ['rseo + rmetadata', 'canonical, JSON-LD, social card rendered from HTML'],
    ['rlegal', 'no cookies or tracking, so no banner'],
    ['rcro + ranalytics', 'one main action, nothing tracked'],
    ['rsecurity', 'CSP with no inline scripts or styles'],
    ['rwebqa', '4 widths, keyboard path, clean console'],
    ['rantislop', 'review on the rendered page'],
    ['rcodereview', 'final read of the diff'],
    ['rdeploy', 'not shipped yet, waiting for a yes'],
  ];
  const ol = $('#route');
  for (const [skill, did] of STEPS) {
    const li = document.createElement('li');
    const c = document.createElement('code'); c.textContent = skill;
    const s = document.createElement('span'); s.textContent = did;
    li.append(c, s); ol.append(li);
  }

  /* ---------- copy buttons ---------- */
  const toast = $('#toast'); let tt;
  document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); toast.textContent = 'copied: ' + b.dataset.copy; }
    catch { toast.textContent = "couldn't copy, select the text instead"; }
    toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 1800);
  }));
})();
