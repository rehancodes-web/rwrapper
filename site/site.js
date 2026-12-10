/* rwrapper site. data.js (window.RW) is the author's real tree from ~/.claude/rwrapper/graph.json */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const fmt = (n) => n.toLocaleString('en-US');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RW = window.RW || { hubs: [] };
  const size = (h) => h.subs.reduce((n, s) => n + s[1].length, 0);

  /* ---------- copy buttons ---------- */
  document.querySelectorAll('[data-copy]').forEach((b) => {
    const tag = b.querySelector('[data-label]');
    b.addEventListener('click', async () => {
      let ok = true;
      try { await navigator.clipboard.writeText(b.dataset.copy); } catch { ok = false; }
      tag.textContent = ok ? 'copied' : 'select it';
      b.classList.toggle('done', ok);
      setTimeout(() => { tag.textContent = 'copy'; b.classList.remove('done'); }, 1800);
    });
  });

  /* ---------- bar widths (CSP blocks inline styles, so they are set here) ---------- */
  document.querySelectorAll('[data-w]').forEach((b) => b.style.setProperty('--w', b.dataset.w));

  /* ---------- hero: the 14 hubs, then print the output line by line ---------- */
  const row = $('#boot-hubs');
  [...RW.hubs].sort((a, b) => size(b) - size(a)).forEach((h) => {
    const li = el('li', null, h.name + ' ');
    li.append(el('span', null, fmt(size(h))));
    row.append(li);
  });
  const boot = $('#boot');
  if (!still) {
    const lines = [...boot.querySelectorAll('.ln')];
    const after = boot.querySelector('.m-after');
    boot.classList.add('boot');
    lines[0].classList.add('shown');
    let i = 1;
    const next = () => {
      if (i >= lines.length) return;
      const ln = lines[i++];
      ln.classList.add('shown');
      if (ln.classList.contains('meter')) {
        after.style.width = '100%';
        requestAnimationFrame(() => after.animate([{ width: '100%' }, { width: '1.5%' }], { duration: 900, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards' }).finished.then(() => { after.style.width = ''; }));
        setTimeout(next, 950);
      } else setTimeout(next, i === 2 ? 520 : 260);
    };
    setTimeout(next, 420);
  }

  /* ---------- route ---------- */
  const DEMO = [
    { p: 'add schema markup and fix the sitemap so google indexes my pages', hits: [['rseo', 31.37], ['ecc-seo-2', 28.88], ['archify', 15.25]] },
    { p: 'animate the hero on scroll with gsap', hits: [['rmotion', 26.62], ['gsap-utils', 16.76], ['ecc-motion-patterns', 15.05]] },
    { p: 'make a pitch deck for investors', hits: [['investor-materials', 22.2], ['bmad-founder-agent-advisor', 17.46], ['pptx', 13.94]] },
    { p: 'write a cold email sequence for a b2b saas', hits: [['cold-email', 23.87], ['prospecting', 22.44], ['emails', 18.74]] },
    { p: 'my docker container keeps restarting, write a healthcheck', hits: [['docker-patterns', 17.28], ['ecc-docker-patterns-5', 16.46], ['ecc-docker-patterns-3', 15.19]] },
    { p: 'cut my token usage, the context fills up too fast', hits: [['headroom', 11.14], ['token-card', 10.53], ['ecc-cost-tracking', 10.3]] },
  ];
  const where = new Map(); // skill -> [hub, section]
  RW.hubs.forEach((h, hi) => h.subs.forEach((s, si) => s[1].forEach((n) => where.set(n, [hi, si]))));
  (RW.dups || []).forEach(([n, to]) => { if (!where.has(n) && where.has(to)) where.set(n, where.get(to)); });
  const hubOf = (skill) => { const w = where.get(skill); return w ? RW.hubs[w[0]] : null; };
  const secOf = (skill) => { const w = where.get(skill); return w ? RW.hubs[w[0]].subs[w[1]][0] : null; };

  const out = $('#route-out'), echo = $('#route-echo'), promptsEl = $('#prompts');
  let timer = 0;
  function show(prompt, hits, guessed) {
    clearTimeout(timer);
    echo.textContent = prompt.length > 48 ? prompt.slice(0, 46) + '…' : prompt;
    out.textContent = '';
    const top = hits[0] && hits[0][0], hub = top && hubOf(top);
    const lines = [];
    const l1 = el('p', 'ln'); l1.append(el('span', 'c-dim', 'hub      '), el('b', 'c-blue', hub ? hub.name : 'none'), el('span', 'c-dim', hub ? '  · ' + hub.what : ''));
    lines.push(l1);
    const l2 = el('p', 'ln'); l2.append(el('span', 'c-dim', 'branch   '), el('span', null, (top && secOf(top)) || '—'));
    lines.push(l2);
    const l3 = el('p', 'ln'); l3.append(el('span', 'c-dim', 'top 3'));
    if (guessed) { l3.append(' '); l3.append(el('span', 'guess', 'guess')); }
    lines.push(l3);
    hits.forEach(([n, s], k) => {
      const p = el('p', 'ln pick');
      p.append(el('span', k ? 'c-dim' : 'c-green', k ? ' ' + (k + 1) : '❯'), el('span', k ? 'c-magenta' : 'c-magenta', n), el('span', 'sc', guessed ? '' : s.toFixed(2)));
      lines.push(p);
    });
    if (top) {
      const h = el('p', 'ln hook');
      h.append('[rwrapper] Likely skill for this task: ', el('b', 'c-fg', top), ` (hub ${hub ? hub.name : '?'}). Read its SKILL.md and follow it if it fits.`);
      lines.push(h);
    } else lines.push(el('p', 'ln c-dim', 'no confident match, so the hook stays quiet and adds 0 tokens'));
    if (still) { out.append(...lines); return; }
    let i = 0;
    const step = () => { out.append(lines[i++]); if (i < lines.length) timer = setTimeout(step, 110); };
    step();
  }
  DEMO.forEach((d, i) => {
    const b = el('button', null, d.p);
    b.type = 'button'; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      [...promptsEl.children].forEach((x, j) => x.setAttribute('aria-pressed', String(i === j)));
      show(d.p, d.hits, false);
    });
    promptsEl.append(b);
  });

  /* a rough in-browser guess: prompt words against skill and section names. the real router is BM25F on full descriptions */
  const STOP = new Set('a an the and or for to of in on my me i it is with this that so be can how do does make want need please some from your our we'.split(' '));
  const stem = (w) => w.replace(/(ing|ed|es|s)$/, '');
  const words = (t) => t.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)).map(stem);
  const index = [];
  RW.hubs.forEach((h) => h.subs.forEach((s) => s[1].forEach((n) => index.push([n, new Set([...words(n.replace(/-/g, ' ')), ...words(s[0])]), new Set(words(h.what))]))));
  function guess(prompt) {
    const q = words(prompt);
    if (!q.length) return [];
    return index.map(([n, own, hw]) => {
      let sc = 0;
      for (const w of q) { if (own.has(w)) sc += 2; else if (hw.has(w)) sc += .5; }
      return [n, sc - n.length / 200];
    }).filter((x) => x[1] >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3);
  }
  $('#ask').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#ask-in').value.trim();
    if (!v) return;
    [...promptsEl.children].forEach((x) => x.setAttribute('aria-pressed', 'false'));
    show(v, guess(v), true);
  });

  let routed = false;
  new IntersectionObserver((es, o) => {
    if (es[0].isIntersecting && !routed) { routed = true; promptsEl.children[0].click(); o.disconnect(); }
  }, { threshold: 0.3 }).observe($('#route'));

  /* ---------- tree ---------- */
  const treeOut = $('#tree-out');
  const total = RW.hubs.reduce((n, h) => n + size(h), 0);
  const root = el('ul');
  const rli = el('li');
  rli.append(el('span', 'root', 'rwrapper'), el('span', 'n', `  ${fmt(total)} skills · ${RW.hubs.length} hubs`));
  const hubsUl = el('ul');
  const SHOW = 40;
  [...RW.hubs].sort((a, b) => size(b) - size(a)).forEach((h) => {
    const li = el('li'), d = el('details'), s = el('summary');
    s.append(el('span', 'hub', h.name), el('span', 'n', `  ${fmt(size(h))}  `), el('span', 'what', h.what));
    d.append(s);
    const secs = el('ul');
    [...h.subs].sort((a, b) => b[1].length - a[1].length).forEach(([name, skills]) => {
      const sli = el('li'), sd = el('details'), ss = el('summary');
      ss.append(el('span', 'sec', name), el('span', 'n', '  ' + skills.length));
      sd.append(ss);
      const ul = el('ul', 'skills');
      const fill = (all) => { ul.textContent = ''; (all ? skills : skills.slice(0, SHOW)).forEach((n) => ul.append(el('li', null, n))); if (!all && skills.length > SHOW) { const more = el('li'); const b = el('button', 'more', `+ ${skills.length - SHOW} more`); b.type = 'button'; b.addEventListener('click', () => fill(true)); more.append(b); ul.append(more); } };
      sd.addEventListener('toggle', () => { if (sd.open && !ul.childElementCount) fill(false); });
      sd.rw = { skills, fill, ul };
      sd.append(ul); sli.append(sd); secs.append(sli);
    });
    d.append(secs); li.append(d); hubsUl.append(li);
  });
  rli.append(hubsUl); root.append(rli); treeOut.append(root);

  const findIn = $('#find-in'), findOut = $('#find-out');
  let ft = 0;
  findIn.addEventListener('input', () => { clearTimeout(ft); ft = setTimeout(find, 140); });
  function find() {
    const q = findIn.value.trim().toLowerCase();
    let n = 0;
    hubsUl.querySelectorAll(':scope > li > details').forEach((hd) => {
      let hubHit = false;
      hd.querySelectorAll(':scope > ul > li > details').forEach((sd) => {
        const { skills, fill, ul } = sd.rw;
        if (q.length < 2) { sd.open = false; ul.textContent = ''; return; }
        const hits = skills.filter((x) => x.includes(q));
        sd.open = hits.length > 0;
        ul.textContent = '';
        if (!hits.length) return;
        hubHit = true; n += hits.length;
        hits.forEach((x) => { const li = el('li'); const i = x.indexOf(q); li.append(x.slice(0, i), el('mark', null, x.slice(i, i + q.length)), x.slice(i + q.length)); ul.append(li); });
        void fill;
      });
      hd.open = hubHit;
    });
    findOut.textContent = q.length < 2 ? '' : n ? `${n} match${n === 1 ? '' : 'es'}` : 'no match';
  }

  /* ---------- flow: the stages this page went through ---------- */
  const FLOW = [
    ['rdiscovery', 'kept the brief from the repo: Claude Code users with big libraries, one action, copy install'],
    ['rbrand', 'voice from the README, numbers only from README and BENCHMARKS'],
    ['rantislop', 'the page is a terminal session, each section a real command'],
    ['rdesignsystem + rtypography', 'ANSI roles as tokens, JetBrains Mono because the medium is a terminal'],
    ['rcopy', 'plain lines, no testimonials since none exist'],
    ['rfrontend', 'plain HTML, CSS and JS, one data file, no build'],
    ['rimagery', 'no images: the tree and the output are the pictures'],
    ['rmotion', 'one moment, the build output printing, still under reduced motion'],
    ['raccessibility', 'skip link, real headings, AA contrast, keyboard paths'],
    ['rperformance', 'no framework, one font family, no layout shift'],
    ['rseo + rmetadata', 'canonical, JSON-LD, social card'],
    ['rlegal', 'no cookies or tracking, so no banner'],
    ['rsecurity', 'CSP with no inline scripts or styles'],
    ['rwebqa', 'checked at 1440, 768 and 390 wide'],
  ];
  const ol = $('#flow');
  FLOW.forEach(([skill, did]) => {
    const li = el('li');
    li.append(el('span', 'st', '✓'));
    const t = el('span'); t.append(el('code', null, skill), ' ', el('span', 'what', did));
    li.append(t); ol.append(li);
  });
})();
