/* how it works: the author's real library as a 3D dot graph, in 4 steps
   1 every skill as a cloud, 2 copies fold into the skill they copy (real duplicate links),
   3 the rest grow into the hub tree, 4 a prompt lights its path to one skill */
(() => {
  const RW = window.RW, DEMO = window.RW_DEMO || [];
  const canvas = document.getElementById('g-canvas');
  if (!RW || !canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stepsEl = document.getElementById('g-steps'), readout = document.getElementById('g-readout');
  const pauseBtn = document.getElementById('g-pause');

  /* deterministic random so the picture is the same on every visit */
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const inSphere = (r) => { let p; do { p = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]; } while (Math.hypot(...p) > 1); return [p[0] * r, p[1] * r, p[2] * r]; };
  const tangent = (d) => { const a = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; const u = norm([d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]]); const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; return [u, v]; };

  /* ---------- nodes ---------- */
  const root = { p: [0, 0, 0] };
  const hubs = [], subs = [], skills = new Map(); // name -> node
  const H = RW.hubs.length, golden = Math.PI * (3 - Math.sqrt(5));
  RW.hubs.forEach((h, hi) => {
    // hubs on a fibonacci sphere, so the tree fills space evenly
    const y = 1 - ((hi + 0.5) / H) * 2, r = Math.sqrt(1 - y * y), t = hi * golden;
    const dir = [Math.cos(t) * r, y * 0.8, Math.sin(t) * r];
    const hub = { name: h.name, dir: norm(dir), p: add([0, 0, 0], norm(dir), 0.5), subs: [] };
    const [u, v] = tangent(hub.dir);
    h.subs.forEach(([label, list], si) => {
      const a = (si / h.subs.length) * Math.PI * 2, spread = 0.18 + Math.min(0.32, h.subs.length * 0.025);
      const sdir = norm(add(add(hub.dir, u, Math.cos(a) * spread), v, Math.sin(a) * spread));
      const sub = { label, hub: hi, p: add([0, 0, 0], sdir, 0.78), leaves: [] };
      const [su, sv] = tangent(sdir);
      const n = list.length, rad = 0.035 + Math.sqrt(n) * 0.012;
      list.forEach((name, li) => {
        // leaves in a small sunflower disc facing outward from the sub
        const rr = rad * Math.sqrt((li + 0.5) / n), aa = li * golden;
        const tp = add(add(add(sub.p, sdir, 0.08 + rnd() * 0.05), su, Math.cos(aa) * rr), sv, Math.sin(aa) * rr);
        const node = { name, hub: hi, sub: subs.length, tree: tp };
        sub.leaves.push(node); skills.set(name, node);
      });
      hub.subs.push(subs.length); subs.push(sub);
    });
    hubs.push(hub);
  });

  /* every installed name gets a dot; copies get the dot of the skill they copy */
  const dupOf = new Map(RW.dups || []);
  const dots = RW.all.map(([name]) => {
    const cloud = inSphere(0.92);
    const real = skills.get(name);
    return { name, cloud, real, target: real ? null : skills.get(dupOf.get(name)) || null, p: cloud.slice(), a: 1 };
  });

  /* ---------- states per step ---------- */
  // each dot has a position and alpha for each step; frames tween between them
  function stateOf(d, step) {
    if (step === 0) return [d.cloud, 0.85];
    if (step === 1) {
      if (d.real) return [d.cloud, 0.85];
      if (d.target) { const t = dots.find((x) => x.real === d.target); return [t ? t.cloud : d.cloud, 0]; }
      return [d.cloud, 0];
    }
    if (d.real) return [d.real.tree, 0.9];
    if (d.target) return [d.target.tree, 0];
    return [d.cloud, 0];
  }
  const byReal = new Map(dots.filter((d) => d.real).map((d) => [d.real, d]));
  // faster lookup than dots.find for step 1
  const stateFast = (d, step) => {
    if (step === 1 && !d.real && d.target) { const t = byReal.get(d.target); return [t ? t.cloud : d.cloud, 0]; }
    return stateOf(d, step);
  };

  let step = -1, from = 0, t0 = 0, dur = 1500, edgesA = 0, routeT = 0, routeIx = 0, route = null;
  const STEPS = [...stepsEl.querySelectorAll('button')];
  const READ = [
    () => '1,985 skills found',
    () => '1,985 → 1,262 after the copies fold',
    () => `1 root · ${hubs.length} hubs · ${subs.length} sections · 1,262 skills`,
    () => route ? `“${route.p}” → ${hubs[route.leaf.hub].name} › ${subs[route.leaf.sub].label} › ${route.leaf.name}` : '',
  ];

  function go(i, user) {
    if (i === step) return;
    if (user) setAuto(false);
    from = step; step = i; t0 = performance.now();
    dots.forEach((d) => { d.from = d.p.slice(); d.fromA = d.a; const [p, a] = stateFast(d, i); d.to = p; d.toA = a; });
    STEPS.forEach((b, j) => b.setAttribute('aria-current', j === i ? 'step' : 'false'));
    if (i === 3) nextRoute();
    readout.textContent = READ[i]();
    wake();
  }
  function nextRoute() {
    for (let k = 0; k < DEMO.length; k++) {
      const d = DEMO[(routeIx + k) % DEMO.length], leaf = skills.get(d.hits[0][0]);
      if (leaf) { route = { p: d.p, leaf }; routeIx = (routeIx + k + 1) % DEMO.length; routeT = performance.now(); readout.textContent = READ[3](); return; }
    }
  }

  /* auto-advance every 4.5s, paused by the button, by picking a step, or when off screen */
  let auto = !reduce, timer = null, visible = false;
  function setAuto(on) { auto = on; pauseBtn.setAttribute('aria-pressed', String(!on)); pauseBtn.textContent = on ? 'pause' : 'play'; schedule(); }
  function schedule() {
    clearTimeout(timer);
    if (!auto || !visible) return;
    timer = setTimeout(() => {
      if (step === 3 && routeIx % 3 !== 0) { nextRoute(); schedule(); return; } // show a few prompts before looping
      go((step + 1) % 4); schedule();
    }, step === 3 ? 3200 : 4500);
  }
  pauseBtn.addEventListener('click', () => setAuto(!auto));
  STEPS.forEach((b, i) => b.addEventListener('click', () => go(i, true)));
  stepsEl.addEventListener('keydown', (e) => {
    const i = STEPS.indexOf(document.activeElement); if (i < 0) return;
    const n = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? (i + 1) % 4 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? (i + 3) % 4 : null;
    if (n !== null) { e.preventDefault(); STEPS[n].focus(); go(n, true); }
  });

  /* ---------- view: slow spin plus drag ---------- */
  let yaw = 0.6, pitch = -0.32, dragging = false, lx = 0, ly = 0, W = 0, Hh = 0, dpr = 1;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    yaw += (e.clientX - lx) * 0.008; pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - ly) * 0.006));
    lx = e.clientX; ly = e.clientY; wake();
  });
  addEventListener('pointerup', () => { dragging = false; });

  function size() {
    const r = canvas.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
    W = r.width; Hh = r.height; canvas.width = W * dpr; canvas.height = Hh * dpr; wake();
  }
  new ResizeObserver(size).observe(canvas);

  const project = (p) => {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
    const x = p[0] * cy - p[2] * sy, z1 = p[0] * sy + p[2] * cy;
    const y = p[1] * cx - z1 * sx, z = p[1] * sx + z1 * cx;
    const s = Math.min(W, Hh) * 0.52 * (2.6 / (2.6 + z));
    return [W / 2 + x * s, Hh / 2 + y * s, z];
  };
  const ease = (t) => 1 - Math.pow(1 - t, 3);

  /* ---------- draw ---------- */
  let raf = 0, last = 0;
  function wake() { if (!raf && visible) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0;
    const dt = Math.min(50, now - (last || now)); last = now;
    if (!reduce && !dragging) yaw += dt * 0.00012;
    const k = reduce ? 1 : ease(Math.min(1, (now - t0) / dur));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, Hh);

    // tree edges fade in on steps 3 and 4
    const wantEdges = step >= 2 ? 1 : 0;
    edgesA += (wantEdges - edgesA) * (reduce ? 1 : Math.min(1, dt / 260));
    if (edgesA > 0.02) drawEdges(edgesA);

    // dots, far ones first so near ones sit on top
    const pts = [];
    for (const d of dots) {
      if (d.from) {
        d.p = [d.from[0] + (d.to[0] - d.from[0]) * k, d.from[1] + (d.to[1] - d.from[1]) * k, d.from[2] + (d.to[2] - d.from[2]) * k];
        d.a = d.fromA + (d.toA - d.fromA) * k;
      }
      if (d.a < 0.02) continue;
      const q = project(d.p); pts.push([q[0], q[1], q[2], d.a, d]);
    }
    pts.sort((a, b) => b[2] - a[2]);
    const lit = step === 3 && route ? route.leaf : null;
    for (const [x, y, z, a, d] of pts) {
      const depth = 0.45 + 0.55 * (1 - (z + 1) / 2);
      ctx.globalAlpha = a * depth;
      ctx.fillStyle = d.real && d.real === lit ? '#e8613a' : '#5d6779';
      const r = d.real && d.real === lit ? 4 : 1.9;
      ctx.fillRect(x - r / 2, y - r / 2, r, r);
    }
    ctx.globalAlpha = 1;
    if (step >= 2) drawStructure(edgesA);
    if (lit) drawRoute(now);

    if (visible && (!reduce || k < 1 || dragging)) raf = requestAnimationFrame(frame);
  }

  function dotted(a, b, gap) {
    // a dotted line made of squares, like the rest of the drawing
    const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.max(2, Math.floor(Math.hypot(dx, dy) / gap));
    for (let i = 0; i <= n; i++) ctx.fillRect(a[0] + dx * i / n - 0.6, a[1] + dy * i / n - 0.6, 1.2, 1.2);
  }
  function drawEdges(alpha) {
    const pr = project(root.p);
    ctx.fillStyle = '#9aa3b2';
    for (const h of hubs) {
      const ph = project(h.p);
      ctx.globalAlpha = 0.7 * alpha; dotted(pr, ph, 4);
      for (const si of h.subs) { ctx.globalAlpha = 0.5 * alpha; dotted(ph, project(subs[si].p), 5); }
    }
    ctx.globalAlpha = 1;
  }
  function drawStructure(alpha) {
    const pr = project(root.p);
    ctx.globalAlpha = alpha;
    for (const s of subs) { const q = project(s.p); ctx.fillStyle = '#5f8fe6'; ctx.fillRect(q[0] - 1.6, q[1] - 1.6, 3.2, 3.2); }
    ctx.font = '700 12px "Mona Sans", system-ui, sans-serif'; ctx.textBaseline = 'middle';
    for (const h of hubs) {
      const q = project(h.p);
      ctx.fillStyle = '#2f6fde'; ctx.beginPath(); ctx.arc(q[0], q[1], 4.5, 0, Math.PI * 2); ctx.fill();
      const lit = route && step === 3 && hubs[route.leaf.hub] === h;
      ctx.fillStyle = lit ? '#b23f1c' : '#2257bd'; ctx.fillText(h.name, q[0] + 8, q[1]);
    }
    ctx.fillStyle = '#e8613a'; ctx.beginPath(); ctx.arc(pr[0], pr[1], 7, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  function drawRoute(now) {
    // the path grows root → hub → section → skill over 900ms
    const leaf = route.leaf, hub = hubs[leaf.hub], sub = subs[leaf.sub];
    const path = [project(root.p), project(hub.p), project(sub.p), project(leaf.tree)];
    const prog = reduce ? 3 : Math.min(3, ((now - routeT) / 900) * 3);
    ctx.strokeStyle = '#e8613a'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(path[0][0], path[0][1]);
    for (let i = 1; i <= 3; i++) {
      const f = Math.max(0, Math.min(1, prog - (i - 1)));
      if (f <= 0) break;
      ctx.lineTo(path[i - 1][0] + (path[i][0] - path[i - 1][0]) * f, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * f);
    }
    ctx.stroke();
    if (prog >= 3) {
      const q = path[3];
      ctx.fillStyle = '#e8613a'; ctx.beginPath(); ctx.arc(q[0], q[1], 5, 0, Math.PI * 2); ctx.fill();
      ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace'; ctx.fillStyle = '#10141c';
      const label = leaf.name, w = ctx.measureText(label).width;
      const x = Math.min(W - w - 14, q[0] + 10), y = q[1] - 14;
      ctx.fillStyle = 'rgba(238,241,244,.92)'; ctx.fillRect(x - 5, y - 10, w + 10, 20);
      ctx.fillStyle = '#10141c'; ctx.fillText(label, x, y);
    }
  }

  /* run only while the section is on screen */
  new IntersectionObserver((es) => {
    visible = es[0].isIntersecting;
    if (visible) { if (step < 0) go(0); wake(); schedule(); } else { clearTimeout(timer); }
  }, { threshold: 0.15 }).observe(canvas);
  if (reduce) setAuto(false);
})();
