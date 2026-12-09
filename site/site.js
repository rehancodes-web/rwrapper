/* rwrapper site. data.js (window.RW) is the author's real tree from ~/.claude/rwrapper/graph.json */
(() => {
  const RW = window.RW;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const fmt = (n) => n.toLocaleString('en-US');

  /* header rule once the page scrolls */
  const top = $('.top');
  addEventListener('scroll', () => top.classList.toggle('scrolled', scrollY > 8), { passive: true });

  /* ---------- hero: the listing as a wall of every real skill name ---------- */
  // storyboard (rare tier, about 2.3s): 0-900ms wall reveals top down, 1200ms everything but the hubs dims, the tally changes
  const wall = $('#wall');
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const names = RW.all.map((a) => a[0]);
  for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  const frag = document.createDocumentFragment();
  for (const n of names) { const s = document.createElement('span'); s.textContent = n; frag.append(s, ' '); }
  wall.append(frag);

  // the 11 hub labels sit on top of 11 names the visitor can see. the names underneath
  // are only hidden, never replaced, so the wall never reflows
  const labels = RW.hubs.map((h) => { const s = document.createElement('span'); s.className = 'h'; s.textContent = h.name; return s; });
  let hidden = [];
  function placeHubs() {
    hidden.forEach((s) => s.classList.remove('gone')); hidden = [];
    labels.forEach((l) => l.remove());
    const box = wall.getBoundingClientRect(), mobile = innerWidth <= 820;
    const seen = [...wall.children].filter((s) => {
      const rs = s.getClientRects();
      if (rs.length !== 1) return false; // skip names broken across lines
      const r = rs[0];
      if (r.bottom > box.bottom - 12 || r.top < box.top + 8) return false;
      return mobile ? r.top > box.bottom - 190 : r.left > box.left + box.width * 0.66 && r.right < box.right - 40;
    });
    if (seen.length < 11) return;
    const step = seen.length / 11;
    labels.forEach((l, i) => {
      const s = seen[Math.floor(i * step + step / 2)], r = s.getBoundingClientRect();
      s.classList.add('gone'); hidden.push(s);
      l.style.left = (r.left - box.left) + 'px'; l.style.top = (r.top - box.top) + 'px';
      wall.append(l);
    });
  }
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(placeHubs, 150); });
  const tallyN = $('#tally-n'), tallyL = $('#tally-l');
  function sort() {
    wall.classList.add('sorted');
    tallyN.textContent = '11 hubs';
    tallyL.textContent = 'is what Claude reads up front, about 1.8k tokens instead of 122k';
  }
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    placeHubs();
    if (reduce) { sort(); return; }
    wall.classList.add('reveal');
    setTimeout(sort, 1200);
  });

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
