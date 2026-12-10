/* rwrapper site. data.js (window.RW) is the author's real tree from ~/.claude/rwrapper/graph.json */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RW = window.RW || { hubs: [], all: [] };
  const size = (h) => h.subs.reduce((n, s) => n + s[1].length, 0);
  const HUBC = ['#5b8cff', '#ff7a45', '#4ce0a0', '#c56cf0', '#ffd166', '#38d6ff', '#ff6b9a', '#9be15d', '#ffa94d', '#8f7bff', '#2ee6c5', '#f783ac', '#74c0fc', '#e9c46a'];

  /* where each skill lives */
  const where = new Map();
  RW.hubs.forEach((h, hi) => h.subs.forEach((s, si) => s[1].forEach((n) => where.set(n, [hi, si]))));
  (RW.dups || []).forEach(([n, to]) => { if (!where.has(n) && where.has(to)) where.set(n, where.get(to)); });
  const hash = (s) => { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };

  /* ---------- copy buttons ---------- */
  document.querySelectorAll('[data-copy]').forEach((b) => {
    const tag = b.querySelector('[data-label]');
    b.addEventListener('click', async () => {
      let ok = true;
      try { await navigator.clipboard.writeText(b.dataset.copy); } catch { ok = false; }
      tag.textContent = ok ? 'Copied' : 'Select it';
      b.classList.toggle('done', ok);
      setTimeout(() => { tag.textContent = 'Copy'; b.classList.remove('done'); }, 1800);
    });
  });

  /* ---------- sample routes: real rwrapper route output ---------- */
  const DEMO = [
    { p: 'add schema markup and fix the sitemap so google indexes my pages', hits: [['rseo', 31.37], ['ecc-seo-2', 28.88], ['archify', 15.25]] },
    { p: 'animate the hero on scroll with gsap', hits: [['rmotion', 26.62], ['gsap-utils', 16.76], ['ecc-motion-patterns', 15.05]] },
    { p: 'make a pitch deck for investors', hits: [['investor-materials', 22.2], ['bmad-founder-agent-advisor', 17.46], ['pptx', 13.94]] },
    { p: 'write a cold email sequence for a b2b saas', hits: [['cold-email', 23.87], ['prospecting', 22.44], ['emails', 18.74]] },
    { p: 'my docker container keeps restarting, write a healthcheck', hits: [['docker-patterns', 17.28], ['ecc-docker-patterns-5', 16.46], ['ecc-docker-patterns-3', 15.19]] },
    { p: 'cut my token usage, the context fills up too fast', hits: [['headroom', 11.14], ['token-card', 10.53], ['ecc-cost-tracking', 10.3]] },
  ];

  /* ================= the stage ================= */
  const cv = $('#swarm'), ctx = cv.getContext('2d');
  const tokEl = $('#tok'), meter = tokEl.parentElement, cap = $('#cap'), pill = $('#pill');
  const phaseLis = [...document.querySelectorAll('.phases li')];
  const names = RW.all.map((x) => x[0]);
  const pts = names.map((n, i) => {
    const w = where.get(n);
    const hub = w ? w[0] : hash(n) % RW.hubs.length;
    return { n, hub, i, ax: 0, ay: 0, bx: 0, by: 0, d: (hash(n) % 1000) / 1000 };
  });
  const byName = new Map(pts.map((p) => [p.n, p]));
  let W = 0, H = 0, DPR = 1, hubPos = [], rootPos = { x: 0, y: 0 }, box = {}, labels = [];

  function layout() {
    const r = cv.getBoundingClientRect();
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const narrow = W < 640;
    /* A: the listing box, too small for everything */
    box = { w: W * (narrow ? .82 : .52), h: H * .30 };
    box.x = (W - box.w) / 2; box.y = H * .2;
    const s = Math.sqrt((box.w * box.h * 2.35) / pts.length);
    const cols = Math.max(1, Math.floor(box.w / s));
    pts.forEach((p, i) => { p.ax = box.x + (i % cols) * s + s / 2; p.ay = box.y + Math.floor(i / cols) * s + s / 2; });
    /* B: root in the middle, 14 hubs on an ellipse, skills in a sunflower around each hub */
    rootPos = { x: W / 2, y: H * .565 };
    const rx = W * (narrow ? .36 : .40), ry = H * (narrow ? .31 : .32);
    const unit = Math.min(W, H) / (narrow ? 640 : 560);
    const counts = RW.hubs.map(() => 0);
    pts.forEach((p) => counts[p.hub]++);
    hubPos = RW.hubs.map((h, k) => {
      const a = -Math.PI / 2 + (k / RW.hubs.length) * Math.PI * 2;
      return { x: rootPos.x + Math.cos(a) * rx, y: rootPos.y + Math.sin(a) * ry, R: (6 + Math.sqrt(counts[k]) * 2.3) * unit, a, name: h.name, c: HUBC[k % HUBC.length], n: counts[k] };
    });
    const seen = RW.hubs.map(() => 0);
    pts.forEach((p) => {
      const hp = hubPos[p.hub], j = seen[p.hub]++, n = hp.n;
      const rr = hp.R * Math.sqrt((j + .5) / n), th = j * 2.399963;
      p.bx = hp.x + Math.cos(th) * rr; p.by = hp.y + Math.sin(th) * rr;
    });
    /* a few names floating in the mess, cut short like the real listing */
    labels = [];
    const step = Math.floor(pts.length / (narrow ? 8 : 16));
    const cut = box.y + box.h + 26;
    for (let k = 0; k < pts.length * 3 && labels.length < (narrow ? 8 : 16); k += step) { const p = pts[(k * 7) % pts.length]; if (Math.abs(p.ay - cut) > 22 && Math.abs(p.ay - (box.y - 18)) > 16 && !labels.includes(p)) labels.push(p); }
  }

  const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const clamp = (v) => Math.max(0, Math.min(1, v));
  /* timeline, ms */
  const T = { mess: 2800, sort: 1900, settle: 1100, per: 2700, n: 3, back: 1200 };
  const routeStart = T.mess + T.sort + T.settle;
  const total = routeStart + T.per * T.n + T.back;
  let t0 = performance.now(), paused = false, pausedAt = 0, visible = true, demoOffset = 0, lastPhase = -1, lastCycle = -1;

  function setPhase(k, prompt) {
    if (k === lastPhase && !prompt) return;
    lastPhase = k;
    phaseLis.forEach((li, j) => li.classList.toggle('on', j === k));
    cap.textContent = [
      '1,974 skills fighting for about 2,000 tokens of listing. Everything under the line gets cut, so Claude guesses from names.',
      'rwrapper reads every skill locally and files it under one of 14 hubs. Only the hubs stay in the listing.',
      prompt ? `“${prompt}” → the hook names the hub and the one skill that fits. Claude reads only that.` : '',
    ][k];
  }

  function draw(now) {
    const t = still ? routeStart + T.per * .75 : (now - t0) % total;
    const cycle = Math.floor((now - t0) / total);
    if (cycle !== lastCycle) { lastCycle = cycle; demoOffset = (cycle * T.n) % DEMO.length; }
    ctx.clearRect(0, 0, W, H);
    /* progress A -> B */
    let g = clamp((t - T.mess) / T.sort);
    if (t > routeStart + T.per * T.n) g = 1 - clamp((t - routeStart - T.per * T.n) / T.back);
    const inRoute = t >= routeStart && t < routeStart + T.per * T.n;
    const ri = inRoute ? Math.floor((t - routeStart) / T.per) : -1;
    const rt = inRoute ? ((t - routeStart) % T.per) / T.per : 0;
    const demo = ri >= 0 ? DEMO[(demoOffset + ri) % DEMO.length] : null;
    const target = demo ? byName.get(demo.hits[0][0]) : null;
    const tHub = target ? target.hub : (demo ? (where.get(demo.hits[0][0]) || [0])[0] : -1);

    /* phase chips, meter, caption */
    if (t < T.mess) setPhase(0); else if (!inRoute) setPhase(1); else if (rt < .05 || lastPhase !== 2) setPhase(2, demo.p);
    const tok = 122000 + (1800 - 122000) * ease(g);
    tokEl.textContent = fmt(tok);
    meter.classList.toggle('ok', g > .6);
    pill.textContent = demo ? demo.p : '';
    pill.classList.toggle('on', !!demo && rt > .04 && rt < .95);

    /* A: the listing box and the cut line */
    const aA = 1 - ease(clamp(g * 1.6));
    if (aA > .01) {
      ctx.save(); ctx.globalAlpha = aA;
      ctx.strokeStyle = 'rgba(242,243,247,.55)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 1.2;
      ctx.strokeRect(box.x - 8, box.y - 8, box.w + 16, box.h + 16);
      ctx.setLineDash([]);
      ctx.fillStyle = '#f2f3f7'; ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillText('skill listing budget · ~1% of context', box.x - 8, box.y - 18);
      ctx.fillStyle = '#ff6b6b';
      ctx.fillText('↓ cut: descriptions dropped, Claude sees names only', box.x - 8, box.y + box.h + 30);
      ctx.restore();
    }
    /* root + spokes in B */
    const aB = ease(clamp((g - .45) / .55));
    if (aB > .01) {
      ctx.save(); ctx.globalAlpha = aB;
      hubPos.forEach((hp, k) => {
        const lit = tHub === k && rt > .12;
        ctx.strokeStyle = lit ? hp.c : 'rgba(120,128,150,.28)'; ctx.lineWidth = lit ? 2.2 : 1;
        ctx.beginPath(); ctx.moveTo(rootPos.x, rootPos.y); ctx.lineTo(hp.x, hp.y); ctx.stroke();
      });
      ctx.restore();
    }

    /* the dots */
    const jitter = now / 1000;
    for (const p of pts) {
      const local = ease(clamp((g - p.d * .35) / .65));
      let x = p.ax + (p.bx - p.ax) * local, y = p.ay + (p.by - p.ay) * local;
      if (local < .02) { x += Math.sin(jitter * 2 + p.i) * .6; y += Math.cos(jitter * 1.7 + p.i) * .6; }
      const over = p.ay > box.y + box.h + 4;
      let col, a = 1, r = 1.7;
      if (local < .5) { col = over ? '#ff6b6b' : '#8a90a2'; a = over ? .85 : .7; }
      else { col = hubPos[p.hub].c; a = .8; }
      if (demo && local > .5) {
        if (p.hub !== tHub) a = .16;
        if (p === target && rt > .45) { r = 5 + Math.sin(rt * 20) * .8; a = 1; }
      }
      ctx.globalAlpha = a; ctx.fillStyle = col;
      ctx.fillRect(x - r / 2, y - r / 2, r, r);
      if (r > 3) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;

    /* names floating in the mess */
    if (aA > .05) {
      ctx.save(); ctx.globalAlpha = aA * .95; ctx.font = '500 11px "JetBrains Mono", monospace';
      labels.forEach((p, k) => {
        const over = p.ay > box.y + box.h;
        const txt = p.n.length > 14 ? p.n.slice(0, 12) + '…' : p.n + ' …';
        const w = ctx.measureText(txt).width;
        const x = Math.min(W - w - 10, Math.max(10, p.ax - w / 2)), y = p.ay + Math.sin(jitter + k) * 2;
        ctx.fillStyle = 'rgba(11,12,16,.85)'; ctx.fillRect(x - 4, y - 11, w + 8, 16);
        ctx.fillStyle = over ? '#ff8f8f' : '#d5d9e2'; ctx.fillText(txt, x, y);
      });
      ctx.restore();
    }

    /* hub labels + root */
    if (aB > .01) {
      ctx.save(); ctx.globalAlpha = aB;
      ctx.textAlign = 'center';
      const small = W < 640;
      hubPos.forEach((hp, k) => {
        const lit = tHub === k && rt > .12;
        const dim = demo && !lit;
        const ox = Math.cos(hp.a) * (hp.R + 14), oy = Math.sin(hp.a) * (hp.R + 14);
        ctx.globalAlpha = aB * (dim ? .35 : 1);
        ctx.font = `700 ${small ? 11 : 13}px "JetBrains Mono", monospace`;
        ctx.fillStyle = lit ? '#fff' : hp.c;
        const hw = ctx.measureText(hp.name).width / 2 + 6;
        ctx.fillText(hp.name, Math.max(hw, Math.min(W - hw, hp.x + ox)), hp.y + oy + (oy > 0 ? 10 : 0));

      });
      ctx.globalAlpha = aB;
      ctx.fillStyle = '#ff7a45'; ctx.beginPath(); ctx.arc(rootPos.x, rootPos.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,122,69,.18)'; ctx.beginPath(); ctx.arc(rootPos.x, rootPos.y, 22 + Math.sin(jitter * 2) * 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    /* the beam: root -> hub -> skill, then the label */
    if (demo && tHub >= 0) {
      const hp = hubPos[tHub];
      const tx = target ? target.bx : hp.x, ty = target ? target.by : hp.y;
      const b1 = ease(clamp((rt - .08) / .22)), b2 = ease(clamp((rt - .3) / .18));
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = '#ff7a45'; ctx.shadowColor = '#ff7a45'; ctx.shadowBlur = 14; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(rootPos.x, rootPos.y);
      ctx.lineTo(rootPos.x + (hp.x - rootPos.x) * b1, rootPos.y + (hp.y - rootPos.y) * b1);
      if (b2 > 0) ctx.lineTo(hp.x + (tx - hp.x) * b2, hp.y + (ty - hp.y) * b2);
      ctx.stroke();
      ctx.restore();
      if (rt > .48) {
        const a = clamp((rt - .48) / .08) * (1 - clamp((rt - .92) / .08));
        const [nm, sc] = demo.hits[0];
        const txt = `${nm}  ${sc.toFixed(2)}`;
        ctx.save(); ctx.globalAlpha = a; ctx.font = '700 14px "JetBrains Mono", monospace';
        const w = ctx.measureText(txt).width + 22;
        let lx = tx - w / 2, ly = ty - 44;
        lx = Math.max(8, Math.min(W - w - 8, lx)); if (ly < 60) ly = ty + 18;
        ctx.fillStyle = '#ff7a45'; roundRect(lx, ly, w, 30, 8); ctx.fill();
        ctx.fillStyle = '#120904'; ctx.fillText(txt, lx + 11, ly + 20);
        ctx.restore();
      }
    }
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  function loop(now) { if (!paused && visible) draw(now); requestAnimationFrame(loop); }
  layout();
  let rz = 0;
  addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { layout(); if (still || paused) draw(paused ? pausedAt : performance.now()); }); });
  if (still) {
    $('#pause').hidden = true;
    const settle = () => { layout(); draw(performance.now()); };
    document.fonts ? document.fonts.ready.then(settle) : settle();
  } else {
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(cv);
    requestAnimationFrame(loop);
    $('#pause').addEventListener('click', (e) => {
      paused = !paused;
      const b = e.currentTarget;
      b.setAttribute('aria-pressed', String(paused)); b.textContent = paused ? 'Play' : 'Pause';
      if (paused) pausedAt = performance.now(); else t0 += performance.now() - pausedAt;
    });
  }

  /* ================= before / after ================= */
  const wall = $('#wall');
  const lines = names.slice(0, 260).map((n) => {
    const p = el('p'); p.append(el('b', null, n), ': ', el('i', null, '…'));
    return p;
  });
  wall.append(...lines, ...lines.map((p) => p.cloneNode(true)));
  const hubsEl = $('#hubs');
  [...RW.hubs].map((h, k) => [h, k]).sort((a, b) => size(b[0]) - size(a[0])).forEach(([h, k]) => {
    const li = el('li'); const b = el('b', null, h.name); b.style.color = HUBC[k % HUBC.length];
    li.append(b, el('span', null, `Hub for ${h.what}: load before …`));
    hubsEl.append(li);
  });

  /* ================= route ================= */
  const promptsEl = $('#prompts'), nodes = [...document.querySelectorAll('.pipe .node')];
  const secOf = (skill) => { const w = where.get(skill); return w ? RW.hubs[w[0]].subs[w[1]][0] : '—'; };
  const hubOf = (skill) => { const w = where.get(skill); return w ? RW.hubs[w[0]].name : '—'; };
  let rtimer = [];
  function show(prompt, hits, guessed) {
    rtimer.forEach(clearTimeout); rtimer = [];
    const top = hits[0];
    $('#p-prompt').textContent = prompt;
    $('#p-hub').textContent = top ? hubOf(top[0]) : 'none';
    $('#p-sec').textContent = top ? secOf(top[0]) : '—';
    const sk = $('#p-skill'); sk.textContent = top ? top[0] : 'no confident match, the hook stays quiet';
    if (guessed && top) { sk.append(' '); sk.append(el('span', 'guess', 'guess')); }
    const ol = $('#p-top'); ol.textContent = '';
    hits.slice(1).forEach(([n, s]) => { const li = el('li'); li.append(el('span', null, n), el('em', null, guessed ? '' : s.toFixed(2))); ol.append(li); });
    nodes.forEach((n) => n.classList.remove('on'));
    nodes.forEach((n, i) => { if (still) n.classList.add('on'); else rtimer.push(setTimeout(() => n.classList.add('on'), 90 + i * 180)); });
  }
  DEMO.forEach((d, i) => {
    const b = el('button', null, d.p);
    b.type = 'button'; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { [...promptsEl.children].forEach((x, j) => x.setAttribute('aria-pressed', String(i === j))); show(d.p, d.hits, false); });
    promptsEl.append(b);
  });
  /* rough in-browser guess from skill and section names; the real router is BM25F over full descriptions */
  const STOP = new Set('a an the and or for to of in on my me i it is with this that so be can how do does make want need please some from your our we'.split(' '));
  const stem = (w) => w.replace(/(ing|ed|es|s)$/, '');
  const words = (t) => t.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)).map(stem);
  const index = [];
  RW.hubs.forEach((h) => h.subs.forEach((s) => s[1].forEach((n) => index.push([n, new Set([...words(n.replace(/-/g, ' ')), ...words(s[0])]), new Set(words(h.what))]))));
  const guess = (prompt) => {
    const q = words(prompt);
    if (!q.length) return [];
    return index.map(([n, own, hw]) => { let sc = 0; for (const w of q) { if (own.has(w)) sc += 2; else if (hw.has(w)) sc += .5; } return [n, sc - n.length / 200]; })
      .filter((x) => x[1] >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3);
  };
  $('#ask').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#ask-in').value.trim();
    if (!v) return;
    [...promptsEl.children].forEach((x) => x.setAttribute('aria-pressed', 'false'));
    show(v, guess(v), true);
  });
  let routed = false;
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting && !routed) { routed = true; promptsEl.children[0].click(); o.disconnect(); } }, { threshold: .3 }).observe($('#route'));

  /* ================= tree ================= */
  const treeOut = $('#tree-out');
  const totalSkills = RW.hubs.reduce((n, h) => n + size(h), 0);
  const root = el('ul'), rli = el('li');
  rli.append(el('span', 'root', 'rwrapper'), el('span', 'n', `  ${fmt(totalSkills)} skills · ${RW.hubs.length} hubs`));
  const hubsUl = el('ul');
  const SHOW = 40;
  [...RW.hubs].sort((a, b) => size(b) - size(a)).forEach((h) => {
    const li = el('li'), d = el('details'), s = el('summary');
    s.append(el('span', 'hub', h.name), el('span', 'n', `  ${fmt(size(h))}  `), el('span', 'what', h.what));
    d.append(s);
    const secs = el('ul');
    [...h.subs].sort((a, b) => b[1].length - a[1].length).forEach(([name, skills]) => {
      const sli = el('li'), sd = el('details'), ss = el('summary');
      ss.append(el('span', null, name), el('span', 'n', '  ' + skills.length));
      sd.append(ss);
      const ul = el('ul', 'skills');
      const fill = (all) => {
        ul.textContent = '';
        (all ? skills : skills.slice(0, SHOW)).forEach((n) => ul.append(el('li', null, n)));
        if (!all && skills.length > SHOW) { const more = el('li'); const b = el('button', 'more', `+ ${skills.length - SHOW} more`); b.type = 'button'; b.addEventListener('click', () => fill(true)); more.append(b); ul.append(more); }
      };
      sd.addEventListener('toggle', () => { if (sd.open && !ul.childElementCount) fill(false); });
      sd.rw = { skills, ul };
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
      let hit = false;
      hd.querySelectorAll(':scope > ul > li > details').forEach((sd) => {
        const { skills, ul } = sd.rw;
        ul.textContent = '';
        if (q.length < 2) { sd.open = false; return; }
        const hits = skills.filter((x) => x.includes(q));
        sd.open = hits.length > 0;
        if (!hits.length) return;
        hit = true; n += hits.length;
        hits.forEach((x) => { const li = el('li'); const i = x.indexOf(q); li.append(x.slice(0, i), el('mark', null, x.slice(i, i + q.length)), x.slice(i + q.length)); ul.append(li); });
      });
      hd.open = hit;
    });
    findOut.textContent = q.length < 2 ? '' : n ? `${n} match${n === 1 ? '' : 'es'}` : 'no match';
  }
})();
