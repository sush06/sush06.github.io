/* Enchanted forest hero: a layered, procedurally generated canvas scene.
 * Fractal trees in parallax layers, god rays, drifting fog, fireflies that
 * gather around the cursor, pollen in the light, falling leaves, glowing
 * mushrooms and swaying grass. No dependencies. */
(() => {
  'use strict';

  const canvas = document.getElementById('forest');
  if (!canvas || !canvas.getContext) return;
  const hero = canvas.closest('.hero') || canvas.parentElement;
  const ctx = canvas.getContext('2d');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const TAU = Math.PI * 2;
  const LIGHT = { x: 0.7, y: -0.08 };

  // Far to near. k = how much the layer lags when the page scrolls (depth cue).
  const LAYERS = [
    { n: 16, scale: 0.34, color: [40, 82, 78], base: 0.62, par: 0.012, depth: 8, k: 0.45 },
    { n: 12, scale: 0.46, color: [26, 58, 54], base: 0.71, par: 0.022, depth: 8, k: 0.32 },
    { n: 9, scale: 0.62, color: [15, 38, 34], base: 0.81, par: 0.038, depth: 9, k: 0.18 },
    { n: 9, scale: 0.9, color: [7, 20, 17], base: 0.88, par: 0.06, depth: 9, k: 0 },
    { n: 2, scale: 0.95, color: [2, 8, 6], base: 1.03, par: 0.1, depth: 10, k: 0, frame: true },
  ];

  let W = 0, H = 0, dpr = 1, small = false;
  let sky, rays = [], fog, vignette, glowSprite, cyanSprite;
  let layers = [], flies = [], motes = [], leaves = [], shrooms = [], grass = [];
  const mouse = { x: 0.5, tx: 0.5, px: -1e4, py: -1e4 };
  let running = false, onScreen = true, raf = 0, last = 0, t = 0, destroyed = false;

  // Lets the 3D scene take over and stop this one.
  window.forest2d = {
    destroy() {
      destroyed = true;
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
  };

  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let v = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
      return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCanvas(w, h, scale) {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(w * scale));
    cv.height = Math.max(1, Math.ceil(h * scale));
    const c = cv.getContext('2d');
    c.scale(scale, scale);
    return [cv, c];
  }

  function sprite(stops) {
    const [cv, c] = makeCanvas(64, 64, 1);
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    stops.forEach(([o, col]) => g.addColorStop(o, col));
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return cv;
  }

  /* ---------- fractal tree ---------- */
  function tree(c, r, x, y, h, maxD, lean) {
    const tips = [];
    const leafR = h * 0.022;
    function branch(x1, y1, len, ang, w, d) {
      const bend = (r() - 0.5) * 0.4;
      const x2 = x1 + Math.cos(ang) * len;
      const y2 = y1 + Math.sin(ang) * len;
      c.lineWidth = Math.max(w, 0.7);
      c.beginPath();
      c.moveTo(x1, y1);
      c.quadraticCurveTo(
        x1 + Math.cos(ang + bend) * len * 0.5,
        y1 + Math.sin(ang + bend) * len * 0.5,
        x2, y2
      );
      c.stroke();
      if (d === 0 || len < 2.5) { tips.push(x2, y2); return; }
      const kids = r() < 0.25 ? 3 : 2;
      const spread = 0.32 + r() * 0.34;
      for (let i = 0; i < kids; i++) {
        let a = ang + (i / (kids - 1) - 0.5) * 2 * spread + (r() - 0.5) * 0.3;
        a += (-Math.PI / 2 - a) * 0.12; // reach for the light
        branch(x2, y2, len * (0.66 + r() * 0.14), a, w * 0.66, d - 1);
      }
    }
    branch(x, y, h * 0.3, -Math.PI / 2 + lean, h * 0.045, maxD);
    c.beginPath();
    for (let i = 0; i < tips.length; i += 2) {
      for (let j = 0; j < 2; j++) {
        const lx = tips[i] + (r() - 0.5) * leafR * 2.4;
        const ly = tips[i + 1] + (r() - 0.5) * leafR * 2;
        const lr = leafR * (0.35 + r() * 0.75);
        c.moveTo(lx + lr, ly);
        c.arc(lx, ly, lr, 0, TAU);
      }
    }
    c.fill();
  }

  function buildLayer(L, i) {
    const r = rng(1009 + i * 7919);
    const pad = Math.ceil(L.par * W) + 8;
    const lw = W + pad * 2;
    const layerScale = Math.min(dpr, 1.25);
    const [cv, c] = makeCanvas(lw, H, layerScale);
    const baseY = H * L.base;
    const waves = [0, 1, 2].map((k) => ({
      a: (H * (0.012 + r() * 0.02)) / (k + 1),
      f: ((0.002 + r() * 0.004) * (k + 1)) * (1200 / Math.max(W, 600)),
      p: r() * TAU,
    }));
    const hill = (x) => waves.reduce((s, w) => s + w.a * Math.sin(x * w.f + w.p), baseY);

    const col = `rgb(${L.color.join(',')})`;
    c.fillStyle = col;
    c.strokeStyle = col;
    c.lineCap = 'round';
    c.lineJoin = 'round';

    if (L.frame) {
      // Two big framing trees leaning into the clearing.
      const h = H * L.scale;
      tree(c, r, pad - W * 0.01, hill(pad) + 6, h, small ? 9 : L.depth, -0.06);
      tree(c, r, pad + W * 1.01, hill(pad + W) + 6, h * 0.9, small ? 9 : L.depth, 0.06);
    } else {
      const n = Math.max(3, Math.round(L.n * (small ? 0.55 : 1) * Math.min(1.3, W / 1300)));
      for (let k = 0; k < n; k++) {
        const x = ((k + 0.15 + r() * 0.7) / n) * lw;
        // Keep a clearing open so the light falls through the middle.
        const fx = (x - pad) / W;
        if (i === 3 && fx > 0.3 && fx < 0.86) continue;
        if (i === 2 && fx > 0.52 && fx < 0.8) continue;
        const gy = hill(x) + 4;
        let h = H * L.scale * (0.75 + r() * 0.4);
        // Keep crowns of the lagging layers inside the canvas (no clipped tops).
        if (L.k > 0) h = Math.min(h, (gy - H * 0.04) / 1.1);
        tree(c, r, x, gy, h, small ? L.depth - 1 : L.depth, (r() - 0.5) * 0.12);
      }
    }

    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= lw + 8; x += 8) c.lineTo(x, hill(x));
    c.lineTo(lw, H);
    c.closePath();
    c.fill();

    return { cv, pad, lw, hill, L };
  }

  /* ---------- static textures ---------- */
  function buildSky() {
    const [cv, c] = makeCanvas(W, H, dpr);
    const g = c.createLinearGradient(0, 0, 0, H);
    // Blue hour: midnight teal above, deep emerald below.
    g.addColorStop(0, '#12312f');
    g.addColorStop(0.5, '#0b221d');
    g.addColorStop(1, '#060d0a');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const lx = W * LIGHT.x, ly = H * LIGHT.y, R = Math.max(W, H) * 0.75;
    const glow = c.createRadialGradient(lx, ly, 0, lx, ly, R);
    glow.addColorStop(0, 'rgba(255,226,165,0.9)');
    glow.addColorStop(0.18, 'rgba(236,196,120,0.4)');
    glow.addColorStop(0.5, 'rgba(90,150,140,0.12)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, W, H);
    return cv;
  }

  function buildRays() {
    const r = rng(42);
    const lx = W * LIGHT.x, ly = H * LIGHT.y, len = H * 1.4;
    const out = [];
    for (let g = 0; g < 3; g++) {
      const [cv, c] = makeCanvas(W, H, Math.min(dpr, 1));
      c.globalCompositeOperation = 'lighter';
      if ('filter' in c) c.filter = 'blur(8px)';
      for (let i = 0; i < 3; i++) {
        const a = Math.PI / 2 + 0.05 + (r() - 0.62) * 1.0;
        const wdt = 0.015 + r() * 0.045;
        const grad = c.createLinearGradient(lx, ly, lx + Math.cos(a) * len, ly + Math.sin(a) * len);
        grad.addColorStop(0, 'rgba(255,236,180,0.34)');
        grad.addColorStop(0.55, 'rgba(230,215,160,0.12)');
        grad.addColorStop(1, 'rgba(230,215,160,0)');
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(lx, ly);
        c.lineTo(lx + Math.cos(a - wdt) * len, ly + Math.sin(a - wdt) * len);
        c.lineTo(lx + Math.cos(a + wdt) * len, ly + Math.sin(a + wdt) * len);
        c.closePath();
        c.fill();
      }
      out.push(cv);
    }
    return out;
  }

  function buildFog() {
    const r = rng(7);
    const fw = Math.max(W, 800) * 1.2, fh = H * 0.32;
    const [cv, c] = makeCanvas(fw, fh, Math.min(dpr, 1));
    for (let i = 0; i < 46; i++) {
      // Blobs near the seam are mirrored so the strip tiles without a seam.
      const x = r() * fw, y = fh * (0.3 + r() * 0.4), rad = fh * (0.25 + r() * 0.35);
      for (const dx of [-fw, 0, fw]) {
        const g = c.createRadialGradient(x + dx, y, 0, x + dx, y, rad);
        g.addColorStop(0, 'rgba(70,118,114,0.05)');
        g.addColorStop(1, 'rgba(70,118,114,0)');
        c.fillStyle = g;
        c.fillRect(x + dx - rad, y - rad, rad * 2, rad * 2);
      }
    }
    return { cv, fw, fh };
  }

  function buildVignette() {
    const [cv, c] = makeCanvas(W, H, Math.min(dpr, 1));
    if (small) {
      c.fillStyle = 'rgba(3,9,8,0.5)';
      c.fillRect(0, 0, W, H);
    } else {
      const left = c.createLinearGradient(0, 0, W * 0.8, 0);
      left.addColorStop(0, 'rgba(3,9,8,0.9)');
      left.addColorStop(0.62, 'rgba(3,9,8,0.72)');
      left.addColorStop(1, 'rgba(3,9,8,0)');
      c.fillStyle = left;
      c.fillRect(0, 0, W, H);
    }
    const top = c.createLinearGradient(0, 0, 0, H * 0.2);
    top.addColorStop(0, 'rgba(4,10,8,0.55)');
    top.addColorStop(1, 'rgba(4,10,8,0)');
    c.fillStyle = top;
    c.fillRect(0, 0, W, H * 0.2);
    const bottom = c.createLinearGradient(0, H * 0.72, 0, H);
    bottom.addColorStop(0, 'rgba(6,13,10,0)');
    bottom.addColorStop(1, 'rgba(6,13,10,1)');
    c.fillStyle = bottom;
    c.fillRect(0, H * 0.72, W, H * 0.28 + 1);
    return cv;
  }

  /* ---------- living things ---------- */
  function seedParticles() {
    const r = Math.random;
    const area = (W * H) / (1440 * 800);
    const nFlies = Math.round((small ? 14 : 28) * Math.min(1.4, Math.max(0.5, area)));
    flies = Array.from({ length: nFlies }, () => ({
      // Mostly on the scenery side, away from the text.
      x: small ? r() * W : (r() < 0.82 ? W * (0.5 + r() * 0.5) : r() * W * 0.5),
      y: H * (0.3 + r() * 0.62), vx: 0, vy: 0,
      a: r() * TAU, z: 0.4 + r() * 0.6, ph: r() * TAU, f: 0.7 + r() * 1.6,
    }));
    motes = Array.from({ length: small ? 24 : 60 }, () => ({
      x: r() * W, y: r() * H, vx: 0.05 + r() * 0.15, vy: -0.05 + r() * 0.18,
      s: 1.5 + r() * 3, ph: r() * TAU,
    }));
    leaves = Array.from({ length: small ? 7 : 14 }, () => newLeaf(true));

    const near = layers[3];
    const rr = rng(99);
    shrooms = [];
    const clusters = small ? 3 : 5;
    for (let k = 0; k < clusters; k++) {
      const cx = near.pad + W * (0.08 + (k + rr() * 0.6) / clusters * 0.86);
      const count = 2 + Math.floor(rr() * 3);
      for (let j = 0; j < count; j++) {
        const x = cx + (rr() - 0.5) * 34;
        shrooms.push({ x, y: near.hill(x) + 3, h: 6 + rr() * 12, w: 5 + rr() * 8, ph: rr() * TAU });
      }
    }
    grass = [];
    for (let x = -10; x < near.lw + 10; x += small ? 7 : 4.5) {
      grass.push({ x, h: 5 + rr() * 16, lean: (rr() - 0.5) * 6, ph: rr() * TAU });
    }
  }

  function newLeaf(anywhere) {
    const r = Math.random;
    return {
      x: r() * W, y: anywhere ? r() * H : -20 - r() * 60,
      vy: 0.35 + r() * 0.5, rot: r() * TAU, vr: (r() - 0.5) * 0.05,
      s: 4 + r() * 5, ph: r() * TAU,
      col: ['#2e5b3d', '#456f3c', '#7a6a32', '#3b6650'][Math.floor(r() * 4)],
    };
  }

  function update(dt) {
    mouse.x += (mouse.tx - mouse.x) * 0.05 * dt;
    const R = Math.min(200, W * 0.2);
    for (const f of flies) {
      f.a += (Math.random() - 0.5) * 0.18 * dt;
      f.vx += Math.cos(f.a) * 0.011 * f.z * dt;
      f.vy += Math.sin(f.a) * 0.008 * f.z * dt;
      const dx = mouse.px - f.x, dy = mouse.py - f.y;
      const d = Math.hypot(dx, dy);
      if (d < R && d > 1) {
        const p = 1 - d / R; // gather and orbit around the cursor
        f.vx += ((dx / d) * 0.02 - (dy / d) * 0.03) * p * dt;
        f.vy += ((dy / d) * 0.02 + (dx / d) * 0.03) * p * dt;
      }
      if (f.y < H * 0.18) f.vy += 0.02 * dt;
      if (f.y > H * 0.96) f.vy -= 0.03 * dt;
      f.vx *= Math.pow(0.95, dt);
      f.vy *= Math.pow(0.95, dt);
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.x < -20) f.x = W + 20;
      if (f.x > W + 20) f.x = -20;
    }
    for (const m of motes) {
      m.x += (m.vx + Math.sin(t * 0.5 + m.ph) * 0.08) * dt;
      m.y += m.vy * dt;
      if (m.x > W + 5) m.x = -5;
      if (m.y > H + 5) m.y = -5;
      if (m.y < -5) m.y = H + 5;
    }
    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i];
      l.y += l.vy * dt;
      l.x += Math.sin(t * 0.9 + l.ph) * 0.6 * dt + 0.15 * dt;
      l.rot += l.vr * dt + Math.sin(t * 1.3 + l.ph) * 0.01;
      if (l.y > H + 20 || l.x > W + 30) leaves[i] = newLeaf(false);
    }
  }

  /* ---------- draw ---------- */
  function draw() {
    const scroll = Math.max(0, Math.min(window.scrollY || 0, H));
    const mx = mouse.x - 0.5;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(sky, 0, 0, W, H);

    const drawLayer = (i) => {
      const ly = layers[i];
      const ox = -ly.pad - mx * ly.L.par * W * 0.5;
      ctx.drawImage(ly.cv, ox, scroll * ly.L.k, ly.lw, H);
      return ox;
    };
    const drawFog = (yFrac, speed, alpha, k) => {
      const off = ((t * speed) % fog.fw + fog.fw) % fog.fw;
      ctx.globalAlpha = alpha;
      const y = H * yFrac + scroll * k;
      for (let x = -off; x < W; x += fog.fw) ctx.drawImage(fog.cv, x, y, fog.fw, fog.fh);
      ctx.globalAlpha = 1;
    };

    drawLayer(0);
    drawFog(0.42, 4, 0.5, 0.45);
    drawLayer(1);

    // God rays breathing slowly.
    ctx.globalCompositeOperation = 'lighter';
    rays.forEach((cv, i) => {
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * (0.21 + i * 0.07) + i * 2.1);
      ctx.drawImage(cv, 0, 0, W, H);
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    drawFog(0.56, -6, 0.45, 0.32);
    drawLayer(2);
    drawFog(0.7, 8, 0.4, 0.18);

    // Pollen, brighter inside the light shaft.
    ctx.globalCompositeOperation = 'lighter';
    const lx = W * LIGHT.x, ly0 = H * LIGHT.y;
    for (const m of motes) {
      const beamX = lx - (m.y - ly0) * 0.28;
      const inBeam = Math.max(0, 1 - Math.abs(m.x - beamX) / (W * 0.22));
      ctx.globalAlpha = (0.12 + inBeam * 0.55) * (0.6 + 0.4 * Math.sin(t * 1.7 + m.ph));
      ctx.drawImage(glowSprite, m.x - m.s, m.y - m.s, m.s * 2, m.s * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    const ox3 = drawLayer(3);

    // Glowing mushrooms on the near ground.
    ctx.globalCompositeOperation = 'lighter';
    for (const s of shrooms) {
      const pulse = 0.55 + 0.35 * Math.sin(t * 1.4 + s.ph);
      const size = s.w * 7;
      ctx.globalAlpha = pulse;
      ctx.drawImage(cyanSprite, s.x + ox3 - size / 2, s.y - s.h - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (const s of shrooms) {
      const x = s.x + ox3;
      ctx.fillStyle = 'rgba(175,215,200,0.75)';
      ctx.fillRect(x - s.w * 0.12, s.y - s.h, s.w * 0.24, s.h);
      ctx.fillStyle = '#7ff3d6';
      ctx.beginPath();
      ctx.ellipse(x, s.y - s.h, s.w * 0.6, s.w * 0.38, 0, Math.PI, TAU);
      ctx.fill();
    }

    // Grass along the near ground.
    ctx.strokeStyle = `rgb(${LAYERS[3].color.join(',')})`;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const near = layers[3];
    for (const g of grass) {
      const x = g.x + ox3;
      if (x < -20 || x > W + 20) continue;
      const y = near.hill(g.x) + 2;
      const sway = Math.sin(t * 1.2 + g.ph + g.x * 0.01) * 3 + g.lean;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + sway * 0.3, y - g.h * 0.5, x + sway, y - g.h);
    }
    ctx.stroke();

    // Fireflies.
    ctx.globalCompositeOperation = 'lighter';
    for (const f of flies) {
      const b = Math.pow(0.5 + 0.5 * Math.sin(t * f.f * 0.5 + f.ph), 3) * 0.85 + 0.1;
      const size = 18 * f.z * (0.6 + 0.4 * b);
      ctx.globalAlpha = b;
      ctx.drawImage(glowSprite, f.x - size / 2, f.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    drawLayer(4);

    for (const l of leaves) {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.rot);
      ctx.scale(1, 0.45 + 0.55 * Math.abs(Math.sin(t * 2 + l.ph)));
      ctx.fillStyle = l.col;
      ctx.beginPath();
      ctx.ellipse(0, 0, l.s, l.s * 0.45, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    ctx.drawImage(vignette, 0, 0, W, H);
  }

  /* ---------- lifecycle ---------- */
  function build() {
    const rect = hero.getBoundingClientRect();
    W = Math.round(rect.width);
    H = Math.round(rect.height);
    if (!W || !H) return false;
    small = W < 720;
    dpr = Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    glowSprite = glowSprite || sprite([
      [0, 'rgba(255,248,228,1)'], [0.12, 'rgba(244,220,160,0.7)'],
      [0.4, 'rgba(244,220,160,0.14)'], [1, 'rgba(244,220,160,0)'],
    ]);
    cyanSprite = cyanSprite || sprite([
      [0, 'rgba(210,255,245,0.9)'], [0.2, 'rgba(110,240,210,0.35)'],
      [1, 'rgba(110,240,210,0)'],
    ]);
    sky = buildSky();
    rays = buildRays();
    fog = buildFog();
    vignette = buildVignette();
    layers = LAYERS.map(buildLayer);
    seedParticles();
    return true;
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(3, (now - last) / 16.67 || 1);
    last = now;
    t = now / 1000;
    update(dt);
    draw();
    if (running) raf = requestAnimationFrame(frame);
  }

  function sync() {
    if (destroyed) return;
    const should = onScreen && !document.hidden && !reduceMotion.matches && W > 0;
    if (should && !running) {
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!should && running) {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    if (reduceMotion.matches && W > 0) {
      t = 4;
      draw(); // one still frame
    }
  }

  function init() {
    if (!build()) return;
    // Let a few seconds of firefly wandering happen before the first frame.
    for (let i = 0; i < 60; i++) { t += 1 / 60; update(1); }
    draw();
    canvas.classList.add('is-ready');
    sync();
  }

  let resizeTimer = 0, lastW = 0, lastH = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (destroyed) return;
      const r = hero.getBoundingClientRect();
      // Ignore small height jitter from mobile browser toolbars.
      if (Math.round(r.width) === lastW && Math.abs(r.height - lastH) < 90) return;
      lastW = Math.round(r.width);
      lastH = r.height;
      if (build()) { draw(); sync(); }
    }, 150);
  }).observe(hero);

  new IntersectionObserver((entries) => {
    onScreen = entries[0].isIntersecting;
    sync();
  }).observe(hero);

  document.addEventListener('visibilitychange', sync);
  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', sync);

  window.addEventListener('pointermove', (e) => {
    const rect = hero.getBoundingClientRect();
    mouse.tx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    mouse.px = e.clientX - rect.left;
    mouse.py = e.clientY - rect.top;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.px = mouse.py = -1e4; mouse.tx = 0.5; });

  const r0 = hero.getBoundingClientRect();
  lastW = Math.round(r0.width);
  lastH = r0.height;
  init();
})();
