/* rwrapper site. data.js (window.RW) is the author's real tree from ~/.claude/rwrapper/graph.json */
(() => {
  const RW = window.RW;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const fmt = (n) => n.toLocaleString('en-US');

  /* header rule once the page scrolls */
  const top = $('.top');
  addEventListener('scroll', () => top.classList.toggle('scrolled', scrollY > 8), { passive: true });

  /* ---------- the listing: every public name as one wall, or the 11 hubs ---------- */
  const wall = $('#wall');
  if (wall) {
    $('#wall-all').textContent = RW.all.map((x) => x[0]).join('  ');
    const hubsEl = $('#wall-hubs');
    RW.hubs.forEach((h) => { const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = h.name; li.append(b, ' ' + h.what); hubsEl.append(li); });
    document.querySelectorAll('.switch button').forEach((btn) => btn.addEventListener('click', () => {
      wall.dataset.view = btn.dataset.view;
      document.querySelectorAll('.switch button').forEach((x) => x.setAttribute('aria-pressed', String(x === btn)));
    }));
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
    { p: 'add schema markup and fix the sitemap so google indexes my pages', hits: [['rseo', 31.11], ['ecc-seo-2', 28.64], ['archify', 15.11]] },
    { p: 'animate the hero on scroll with gsap', hits: [['rmotion', 26.85], ['gsap-utils', 16.91], ['ecc-motion-patterns', 15.19]] },
    { p: 'make a pitch deck for investors', hits: [['investor-materials', 22.21], ['bmad-founder-agent-advisor', 17.46], ['pptx', 13.94]] },
    { p: 'write a cold email sequence for a b2b saas', hits: [['cold-email', 23.87], ['prospecting', 22.45], ['emails', 18.74]] },
    { p: 'my docker container keeps restarting, write a healthcheck', hits: [['docker-patterns', 17.28], ['ecc-docker-patterns-5', 16.46], ['ecc-docker-patterns-3', 15.19]] },
    { p: 'cut my token usage, the context fills up too fast', hits: [['headroom', 11.07], ['token-card', 10.4], ['ecc-cost-tracking', 10.18]] },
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
    ['rantislop', 'dark technical theme, live route diagram instead of a mascot'],
    ['rdesignsystem + rtypography', 'dark tokens checked for AA, Geist and Geist Mono'],
    ['rcopy', 'only real numbers, no testimonials since none exist'],
    ['rfrontend', 'plain HTML, CSS and JS for one page'],
    ['rimagery', 'the real graph as live HTML and canvas, no stock images'],
    ['rmotion', 'one live routing moment, static under reduced motion'],
    ['raccessibility', 'skip link, tabs pattern, AA contrast'],
    ['rperformance', 'no framework, one data file, no layout shift'],
    ['rseo + rmetadata', 'canonical, JSON-LD, social card rendered from HTML'],
    ['rlegal', 'no cookies or tracking, so no banner'],
    ['rcro + ranalytics', 'one main action, nothing tracked'],
    ['rsecurity', 'CSP with no inline scripts or styles'],
    ['rwebqa', '4 widths, keyboard path, clean console'],
    ['rantislop', 'review on the rendered page'],
    ['rcodereview', 'final read of the diff'],
    ['rdeploy', 'shipped to GitHub Pages after a yes'],
  ];
  const ol = $('#route');
  for (const [skill, did] of STEPS) {
    const li = document.createElement('li');
    const c = document.createElement('code'); c.textContent = skill;
    const s = document.createElement('span'); s.textContent = did;
    li.append(c, s); ol.append(li);
  }

  /* ---------- hero: live route through hub, branch, skill ---------- */
  const router = $('#router');
  if (router) {
    const SVGNS = 'http://www.w3.org/2000/svg';
    const rText = $('#r-text'), rHubs = $('#r-hubs'), rBr = $('#r-branches'), rSk = $('#r-skills'), rOut = $('#r-out'), cols = $('#r-cols'), wires = $('#r-wires');
    wires.innerHTML = '<defs><linearGradient id="wire" x1="0" x2="1"><stop offset="0" stop-color="#5b8cff"/><stop offset="1" stop-color="#38d6ff"/></linearGradient></defs>';
    const hubLis = RW.hubs.map((h) => { const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = h.name; li.append(b); rHubs.append(li); return li; });
    let n = 0, timer = null, live = false, cur = null;
    const short = (s) => (s.length > 22 ? s.slice(0, 21) + '…' : s);

    function wire(a, b, cls) {
      const c = cols.getBoundingClientRect(), A = a.getBoundingClientRect(), B = b ? b.getBoundingClientRect() : null;
      const x1 = b ? A.right - c.left : A.left - c.left - 6, y1 = b ? A.top + A.height / 2 - c.top : -14;
      const T = b || a, R = T.getBoundingClientRect();
      const x2 = R.left - c.left, y2 = R.top + R.height / 2 - c.top;
      const p = document.createElementNS(SVGNS, 'path');
      const mx = (x1 + x2) / 2;
      p.setAttribute('d', b ? `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}` : `M${x1} ${y1} L${x1} ${y2 - 8} Q${x1} ${y2} ${x2} ${y2}`);
      if (cls) p.setAttribute('class', cls);
      wires.append(p);
    }
    function drawWires() {
      wires.querySelectorAll('path').forEach((p) => p.remove());
      if (!cur || getComputedStyle(wires).display === 'none') return;
      const hub = rHubs.querySelector('.lit'), br = rBr.querySelector('.lit'), sk = [...rSk.children];
      if (hub && cur.stage >= 1) wire(hub, null, 'flow');
      if (hub && br && cur.stage >= 2) wire(hub, br, 'flow');
      if (br && cur.stage >= 3) sk.forEach((s, i) => wire(br, s, i === 0 ? 'flow' : ''));
    }
    function show(i) {
      const d = DEMO[i], [hi, si] = where.get(d.hits[0][0]) || [0, 0], hub = RW.hubs[hi];
      cur = { stage: 0 };
      hubLis.forEach((li) => li.classList.remove('lit'));
      rBr.textContent = ''; rSk.textContent = ''; rOut.textContent = '';
      const picks = [si, ...hub.subs.map((_, k) => k).filter((k) => k !== si)].slice(0, 5).sort((a, b) => a - b);
      const brLis = picks.map((k) => { const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = short(hub.subs[k][0]); const c = document.createElement('i'); c.textContent = hub.subs[k][1].length; li.append(b, c); li.dataset.k = k; rBr.append(li); return li; });
      const skLis = d.hits.map(([name, s], k) => { const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = name; const c = document.createElement('i'); c.textContent = s.toFixed(1); li.append(b, c); li.style.opacity = '0'; rSk.append(li); return li; });
      drawWires();
      const steps = [
        () => { hubLis[hi].classList.add('lit'); cur.stage = 1; },
        () => { brLis.find((li) => +li.dataset.k === si).classList.add('lit'); cur.stage = 2; },
        () => { skLis.forEach((li, k) => { li.style.opacity = '1'; if (k === 0) li.classList.add('top'); }); cur.stage = 3; },
        () => { rOut.innerHTML = ''; const h = document.createElement('span'); h.className = 'hk'; h.textContent = '[rwrapper] '; const b = document.createElement('b'); b.textContent = d.hits[0][0]; rOut.append(h, 'Likely skill: ', b, ` (hub ${hub.name}). Close second: ${d.hits[1][0]}`); },
      ];
      const typeAll = reduce;
      let t = 0;
      rText.textContent = typeAll ? d.p : '';
      const run = () => { steps.forEach((f, k) => setTimeout(() => { if (cur && cur.id === i) { f(); drawWires(); } }, 380 + k * 520)); };
      cur.id = i;
      if (typeAll) return run();
      const tick = () => { if (cur.id !== i) return; t++; rText.textContent = d.p.slice(0, t); if (t < d.p.length) setTimeout(tick, 24 + Math.random() * 28); else run(); };
      tick();
    }
    function loop() { show(n); n = (n + 1) % DEMO.length; timer = setTimeout(loop, 6400); }
    new IntersectionObserver((es) => {
      const v = es[0].isIntersecting;
      if (v && !live) { live = true; loop(); }
      if (!v && live) { live = false; clearTimeout(timer); }
    }, { threshold: 0.25 }).observe(router);
    addEventListener('resize', () => drawWires(), { passive: true });
    if (document.fonts) document.fonts.ready.then(drawWires);
  }

  /* ---------- copy buttons ---------- */
  const toast = $('#toast'); let tt;
  document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); toast.textContent = 'copied: ' + b.dataset.copy; }
    catch { toast.textContent = "couldn't copy, select the text instead"; }
    toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 1800);
  }));
})();
