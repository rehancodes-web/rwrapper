/* hero: the author's real tree as a live 2D graph. root, 11 hubs and 90 sections run in a small
   force layout; the 1,262 skills sit in a sunflower around their section and move with it */
(() => {
  const RW = window.RW;
  const canvas = document.getElementById('hg-canvas');
  if (!RW || !canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sel = document.getElementById('hg-hub'), search = document.getElementById('hg-search');
  const status = document.getElementById('hg-status'), resetBtn = document.getElementById('hg-reset');

  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const golden = Math.PI * (3 - Math.sqrt(5));

  /* ---------- graph ---------- */
  const nodes = [], links = [];
  const root = { kind: 'root', name: 'rwrapper', r: 9, charge: 900 };
  nodes.push(root);
  const leaves = [];
  RW.hubs.forEach((h, hi) => {
    const hub = { kind: 'hub', name: h.name, hi, r: 6.5, charge: 1700 };
    nodes.push(hub); links.push([root, hub, 200]);
    h.subs.forEach(([label, list]) => {
      const sec = { kind: 'sec', name: label, hi, r: 3.4, n: list.length, charge: 120 + list.length * 14, leaves: [] };
      nodes.push(sec); links.push([hub, sec, 46 + Math.sqrt(list.length) * 6]);
      list.forEach((name, i) => {
        const rr = 6 + Math.sqrt(i + 1) * 3.1, a = i * golden;
        const lf = { name, hi, sec, dx: Math.cos(a) * rr, dy: Math.sin(a) * rr, hit: false };
        sec.leaves.push(lf); leaves.push(lf);
      });
    });
  });
  RW.hubs.forEach((h, i) => { const o = document.createElement('option'); o.value = i; o.textContent = h.name; sel.append(o); });

  function scatter() {
    seed = 3;
    for (const n of nodes) { n.x = (rnd() - 0.5) * 600; n.y = (rnd() - 0.5) * 400; n.vx = 0; n.vy = 0; }
    root.x = 0; root.y = 0;
    alpha = 1;
  }

  /* ---------- force layout: repulsion, springs, gentle pull to the middle ---------- */
  let alpha = 1;
  function tick() {
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        let dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy + 0.01;
        if (d2 > 160000) continue;
        const f = (a.charge + b.charge) * 0.5 / d2 * alpha, d = Math.sqrt(d2);
        dx /= d; dy /= d;
        a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f;
      }
    }
    for (const [a, b, len] of links) {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, k = (d - len) / d * 0.06 * alpha;
      a.vx += dx * k; a.vy += dy * k; b.vx -= dx * k; b.vy -= dy * k;
    }
    for (const n of nodes) {
      n.vx -= n.x * 0.004 * alpha; n.vy -= n.y * 0.006 * alpha;
      if (n === drag) { n.vx = n.vy = 0; continue; }
      n.vx *= 0.82; n.vy *= 0.82; n.x += n.vx; n.y += n.vy;
    }
    alpha = Math.max(0.02, alpha * 0.985);
  }

  /* ---------- view ---------- */
  let W = 0, H = 0, dpr = 1, scale = 1, ox = 0, oy = 0;
  function fit() {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const n of nodes) { const pad = n.kind === 'sec' ? 8 + Math.sqrt(n.n) * 3.2 : 30; x0 = Math.min(x0, n.x - pad); x1 = Math.max(x1, n.x + pad); y0 = Math.min(y0, n.y - pad); y1 = Math.max(y1, n.y + pad); }
    const target = Math.min((W - 40) / (x1 - x0), (H - 30) / (y1 - y0), 1.6);
    scale += (target - scale) * (reduce ? 1 : 0.08);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    ox += (W / 2 - cx * scale - ox) * (reduce ? 1 : 0.08); oy += (H / 2 - cy * scale - oy) * (reduce ? 1 : 0.08);
  }
  const sx = (x) => ox + x * scale, sy = (y) => oy + y * scale;
  function size() {
    const r = canvas.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
    W = r.width; H = r.height; canvas.width = W * dpr; canvas.height = H * dpr; wake();
  }
  new ResizeObserver(size).observe(canvas);

  /* ---------- focus and search ---------- */
  let focus = -1, query = '', hover = null, matches = 0;
  const hitSecs = new Set(), hitHubs = new Set();
  sel.addEventListener('change', () => { focus = Number(sel.value); describe(); wake(); });
  search.addEventListener('input', () => {
    query = search.value.trim().toLowerCase(); matches = 0;
    hitSecs.clear(); hitHubs.clear();
    for (const l of leaves) { l.hit = query.length > 1 && l.name.toLowerCase().includes(query); if (l.hit) { matches++; hitSecs.add(l.sec); hitHubs.add(l.hi); } }
    describe(); wake();
  });
  resetBtn.addEventListener('click', () => { focus = -1; sel.value = '-1'; search.value = ''; query = ''; leaves.forEach((l) => (l.hit = false)); scatter(); describe(); wake(); });
  function describe() {
    if (query.length > 1) {
      const first = leaves.find((l) => l.hit);
      status.textContent = matches ? `${matches} skill${matches > 1 ? 's' : ''} match “${search.value.trim()}”` + (first ? ` · first: ${RW.hubs[first.hi].name} › ${first.sec.name} › ${first.name}` : '') : `no skill matches “${search.value.trim()}”`;
    } else if (focus >= 0) {
      const h = RW.hubs[focus];
      status.textContent = `${h.name}: ${h.subs.length} sections, ${h.subs.reduce((n, s) => n + s[1].length, 0)} skills · ${h.what}`;
    } else status.textContent = '1 root · 11 hubs · 90 sections · 1,262 skills · drag any dot';
  }

  /* ---------- drag and hover ---------- */
  let drag = null;
  const pick = (e) => {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = 18 * 18;
    for (const n of nodes) { const dx = sx(n.x) - x, dy = sy(n.y) - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = n; } }
    return [best, x, y];
  };
  canvas.addEventListener('pointerdown', (e) => {
    const [n] = pick(e); if (!n) return;
    drag = n; canvas.setPointerCapture(e.pointerId); alpha = Math.max(alpha, 0.35); e.preventDefault(); wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    const [n, x, y] = pick(e);
    if (drag) { drag.x = (x - ox) / scale; drag.y = (y - oy) / scale; alpha = Math.max(alpha, 0.3); }
    if (n !== hover) { hover = n; canvas.style.cursor = n ? 'grab' : 'default'; }
    wake();
  });
  addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('pointerleave', () => { hover = null; wake(); });

  /* ---------- draw ---------- */
  let raf = 0, visible = true;
  function wake() { if (!raf && visible) raf = requestAnimationFrame(frame); }
  function frame() {
    raf = 0;
    const steps = reduce ? 0 : 2;
    for (let i = 0; i < steps; i++) tick();
    fit();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const searching = query.length > 1 && matches > 0;
    const dim = (hi, n) => (focus >= 0 && hi !== focus) || (searching && !(n && n.kind === 'hub' ? hitHubs.has(hi) : n && n.kind === 'sec' ? hitSecs.has(n) : false));

    // links
    ctx.lineWidth = 1;
    for (const [a, b] of links) {
      ctx.strokeStyle = dim(b.hi, b) ? 'rgba(17,17,17,.05)' : 'rgba(17,17,17,.16)';
      ctx.beginPath(); ctx.moveTo(sx(a.x), sy(a.y)); ctx.lineTo(sx(b.x), sy(b.y)); ctx.stroke();
    }
    // skills around their section
    const lr = Math.max(0.9, 1.3 * Math.min(1.3, scale));
    for (const l of leaves) {
      const x = sx(l.sec.x + l.dx), y = sy(l.sec.y + l.dy);
      if (l.hit) continue;
      ctx.fillStyle = dim(l.hi) ? 'rgba(130,130,130,.12)' : 'rgba(110,110,110,.5)';
      ctx.fillRect(x - lr / 2, y - lr / 2, lr, lr);
    }
    ctx.fillStyle = '#e8613a';
    for (const l of leaves) if (l.hit) { ctx.beginPath(); ctx.arc(sx(l.sec.x + l.dx), sy(l.sec.y + l.dy), 3, 0, Math.PI * 2); ctx.fill(); }

    // sections, hubs, root
    for (const n of nodes) {
      const x = sx(n.x), y = sy(n.y), faded = n.kind !== 'root' && dim(n.hi, n);
      ctx.globalAlpha = faded ? 0.18 : 1;
      ctx.fillStyle = n.kind === 'root' ? '#e8613a' : n.kind === 'hub' ? '#111' : '#9a9a9a';
      ctx.beginPath(); ctx.arc(x, y, n.r * (n === hover ? 1.35 : 1), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const n of nodes) {
      const x = sx(n.x), y = sy(n.y), faded = n.kind !== 'root' && dim(n.hi, n);
      const showSec = n.kind === 'sec' && (n === hover || (focus === n.hi) || (searching && hitSecs.has(n)) || scale > 1.25);
      if (n.kind === 'sec' && !showSec) continue;
      ctx.globalAlpha = faded ? 0.25 : 1;
      if (n.kind === 'sec') { ctx.font = '500 10.5px "Mona Sans", system-ui, sans-serif'; ctx.fillStyle = '#555'; label(n.name + (n === hover ? ` · ${n.n}` : ''), x, y + 6); }
      else { ctx.font = (n.kind === 'root' ? '700 13px' : '650 12.5px') + ' "Mona Sans", system-ui, sans-serif'; ctx.fillStyle = '#111'; label(n.name, x, y + n.r + 4); }
    }
    ctx.globalAlpha = 1;
    if (!reduce && (alpha > 0.03 || drag)) raf = requestAnimationFrame(frame);
  }
  function label(t, x, y) {
    const w = ctx.measureText(t).width;
    ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(x - w / 2 - 3, y - 1, w + 6, 15); ctx.restore();
    ctx.fillText(t, x, y);
  }

  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) wake(); }).observe(canvas);
  scatter();
  if (reduce) { for (let i = 0; i < 400; i++) tick(); alpha = 0.02; }
  describe();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(wake);
})();
