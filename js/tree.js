/* Árbol de Navidad animado en canvas.
   Secuencia (igual que el video de referencia):
   0–5 s   la cámara se aleja desde las ramas hasta ver el árbol completo
   ~4.8 s  se enciende la estrella con un destello
   5–8 s   aparecen las espirales de luz
   8 s +   chispas que estallan a los lados y nieve */
(() => {
  const canvas = document.getElementById('tree');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const TAU = Math.PI * 2;
  const R = 0.42;          // radio de la base del árbol (unidades del mundo)
  const D_END = 2.8;       // distancia final de la cámara
  const D_START = 0.7;     // distancia inicial (pegada a las ramas)

  let W = 0, H = 0, DPR = 1, mobile = false;
  let f = 1, cx = 0, cy = 0;
  let needles = [], ornaments = [], spirals = [], flakes = [], bursts = [];
  let running = true, rafId = 0;
  const start = performance.now();
  let last = start;
  let nextBurst = 8.5;
  const timeOffset = reduce ? 9 : 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeInOut = (t) => {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };

  // Radio máximo del árbol a la altura y (0 = base, 1 = punta), con "pisos" de ramas
  function rmax(y) {
    if (y < 0 || y > 1) return 0;
    return R * (1 - y) * (1 - 0.2 * ((y * 6) % 1));
  }

  function sprite(inner, outer) {
    const s = document.createElement('canvas');
    s.width = s.height = 64;
    const g = s.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, inner);
    grd.addColorStop(0.22, outer);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return s;
  }
  const glowWhite = sprite('rgba(255,255,255,1)', 'rgba(150,205,255,0.35)');
  const glowBlue = sprite('rgba(225,242,255,1)', 'rgba(70,150,255,0.42)');
  const glowGold = sprite('rgba(255,244,215,1)', 'rgba(255,190,90,0.35)');

  function build() {
    const N = mobile ? 3400 : 5200;
    needles = [];
    // Ramas: líneas que salen del tronco y caen un poco; las partículas se agrupan sobre ellas
    const branches = [];
    for (let i = 0; i < 170; i++) {
      branches.push({ y: 1 - Math.sqrt(Math.random()) * 0.97, a: Math.random() * TAU });
    }
    for (let i = 0; i < N; i++) {
      let x, y, z, u;
      if (Math.random() < 0.62) {
        const br = branches[(Math.random() * branches.length) | 0];
        u = Math.pow(Math.random(), 0.6);            // posición a lo largo de la rama
        const rr = rmax(br.y) * (0.15 + 0.88 * u);
        const a = br.a + rand(-0.12, 0.12) * (1 - u * 0.5);
        x = Math.cos(a) * rr + rand(-0.012, 0.012);
        z = Math.sin(a) * rr + rand(-0.012, 0.012);
        y = br.y - 0.09 * u * u + rand(-0.01, 0.01);
      } else {
        const yy = 1 - Math.sqrt(Math.random());    // más puntos abajo, donde el árbol es más ancho
        u = Math.random();
        const rr = rmax(yy) * (0.3 + 0.7 * Math.pow(u, 0.4));
        const a = Math.random() * TAU;
        x = Math.cos(a) * rr;
        z = Math.sin(a) * rr;
        y = yy - 0.06 * (rr / R) * Math.random();
      }
      needles.push({
        x, y, z,
        b: 0.4 + 0.6 * Math.pow(u, 1.4),            // más brillo hacia las puntas
        tw: Math.random() * TAU,
        sp: Math.random() < 0.07,                   // algunos destellan
      });
    }

    ornaments = [];
    const colors = [
      ['#f6d06a', '#7a4d0c'], // dorado
      ['#68c9e2', '#0f4257'], // azul hielo
      ['#f1f5fa', '#56677a'], // plata
    ];
    let tries = 0;
    while (ornaments.length < 34 && tries++ < 600) {
      const y = rand(0.03, 0.86);
      const a = Math.random() * TAU;
      const rr = rmax(y) * rand(0.88, 1.02);
      const p = {
        x: Math.cos(a) * rr, y, z: Math.sin(a) * rr,
        size: rand(0.015, 0.023) * (1 - y * 0.35),
        c: colors[ornaments.length % colors.length],
      };
      if (ornaments.some((o) => Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < 0.075)) continue;
      ornaments.push(p);
    }

    spirals = [];
    const M = mobile ? 150 : 210;
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < M; i++) {
        const t = i / (M - 1);
        const y = -0.04 + t * 1.06;
        const ang = t * 3.3 * TAU + k * Math.PI;
        const rr = rmax(clamp(y, 0, 1)) * 1.15 + 0.04 + 0.04 * (1 - t);
        spirals.push({ x: Math.cos(ang) * rr, y, z: Math.sin(ang) * rr, t, k });
      }
    }

    flakes = [];
    const F = mobile ? 45 : 80;
    for (let i = 0; i < F; i++) {
      flakes.push({ x: rand(0, W), y: rand(0, H), r: rand(0.6, 2), vy: rand(10, 28), ph: rand(0, TAU) });
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    W = rect.width;
    H = rect.height;
    const wasMobile = mobile;
    mobile = W < 700;
    DPR = Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    // Escala para que el árbol completo (con espirales) quepa en pantalla
    const scale = Math.min((H * 0.56) / 1.12, (W * 0.98) / 1.12);
    f = scale * D_END;
    cx = W / 2;
    cy = H * 0.41;
    if (!needles.length || wasMobile !== mobile) build();
    else flakes.forEach((fl) => { fl.x = rand(0, W); fl.y = rand(0, H); });
  }

  function spawnBurst(t) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const half = 0.55 * (f / D_END);
    const minOff = Math.min(half * 0.8, W / 2 - 40);
    const x = clamp(cx + side * rand(minOff, Math.max(minOff + 1, W / 2 - 35)), 30, W - 30);
    const y = rand(H * 0.1, H * 0.5);
    const ring = Math.random() < 0.5;
    const n = mobile ? 42 : 64;
    const parts = [];
    for (let i = 0; i < n; i++) {
      parts.push({ a: Math.random() * TAU, v: ring ? rand(0.9, 1) : Math.sqrt(Math.random()), tw: rand(0, TAU) });
    }
    bursts.push({ x, y, R: rand(26, 52) * (mobile ? 0.85 : 1), born: t, life: 2.4, gold: Math.random() < 0.35, parts });
  }

  function frame(now) {
    if (!running) return;
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - start) / 1000 + timeOffset;

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);

    // Cámara: se aleja y sube la mirada durante la intro
    const intro = easeInOut(t / 5.2);
    const D = D_START + (D_END - D_START) * intro;
    const ly = 0.32 + (0.5 - 0.32) * intro;
    const rot = t * 0.22 + 0.6;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const fade = clamp(t / 0.8, 0, 1);

    // --- Nieve (fondo)
    ctx.fillStyle = '#ffffff';
    for (const fl of flakes) {
      fl.y += fl.vy * dt;
      fl.x += Math.sin(t * 0.8 + fl.ph) * 10 * dt;
      if (fl.y > H + 5) { fl.y = -5; fl.x = rand(0, W); }
      ctx.globalAlpha = 0.25 + 0.3 * (fl.r / 2);
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, fl.r, 0, TAU);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'lighter';

    // --- Ramas (partículas)
    ctx.fillStyle = '#cfe6ff';
    for (let i = 0; i < needles.length; i++) {
      const p = needles[i];
      const x = p.x * cs - p.z * sn;
      const z = p.x * sn + p.z * cs;
      const d = D - z;
      if (d < 0.12) continue;
      const k = f / d;
      const sx = cx + x * k;
      const sy = cy - (p.y - ly) * k;
      if (sx < -30 || sx > W + 30 || sy < -30 || sy > H + 30) continue;
      const depth = 0.45 + 0.55 * (z / R * 0.5 + 0.5);
      const tw = 0.65 + 0.35 * Math.sin(t * 2.2 + p.tw);
      const a = p.b * depth * tw * fade;
      const s = clamp(k * 0.0034, 1, 6);
      ctx.globalAlpha = a;
      if (p.sp || s > 2.4) {
        const g = p.sp ? s * 6 * (0.6 + 0.4 * tw) : s * 1.6;
        ctx.drawImage(glowWhite, sx - g, sy - g, g * 2, g * 2);
      } else {
        ctx.fillRect(sx - s / 2, sy - s / 2, s, s);
      }
    }

    // --- Esferas (ordenadas por profundidad)
    ctx.globalCompositeOperation = 'source-over';
    const proj = [];
    for (const o of ornaments) {
      const x = o.x * cs - o.z * sn;
      const z = o.x * sn + o.z * cs;
      const d = D - z;
      if (d < 0.15) continue;
      const k = f / d;
      proj.push({ o, z, k, sx: cx + x * k, sy: cy - (o.y - ly) * k });
    }
    proj.sort((a, b) => a.z - b.z);
    for (const p of proj) {
      const r = p.o.size * p.k;
      if (p.sx < -r || p.sx > W + r || p.sy < -r || p.sy > H + r) continue;
      const a = (0.3 + 0.7 * (p.z / R * 0.5 + 0.5)) * fade;
      const grd = ctx.createRadialGradient(p.sx - r * 0.35, p.sy - r * 0.4, r * 0.08, p.sx, p.sy, r);
      grd.addColorStop(0, '#ffffff');
      grd.addColorStop(0.28, p.o.c[0]);
      grd.addColorStop(1, p.o.c[1]);
      ctx.globalAlpha = a;
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, r, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a * 0.45;
      const g = r * 1.8;
      ctx.drawImage(p.o.c[0] === '#f6d06a' ? glowGold : glowWhite, p.sx - g, p.sy - g, g * 2, g * 2);
      ctx.globalCompositeOperation = 'source-over';
    }

    ctx.globalCompositeOperation = 'lighter';

    // --- Espirales de luz
    const reveal = easeOut((t - 5.2) / 2.6);
    if (reveal > 0) {
      for (const p of spirals) {
        if (p.t > reveal) continue;
        const x = p.x * cs - p.z * sn;
        const z = p.x * sn + p.z * cs;
        const d = D - z;
        if (d < 0.15) continue;
        const k = f / d;
        const sx = cx + x * k;
        const sy = cy - (p.y - ly) * k;
        const depth = clamp(0.3 + 0.7 * (z / 0.55 * 0.5 + 0.5), 0.25, 1);
        const pulse = Math.pow(0.5 + 0.5 * Math.sin(p.t * 60 - t * 4 + p.k * 2), 6);
        const head = reveal < 1 ? Math.max(0, 1 - (reveal - p.t) * 25) : 0;
        const a = clamp((0.45 + 0.55 * pulse + head) * depth, 0, 1);
        const s = clamp(k * 0.0042, 1, 5) * (1 + head * 1.5);
        const g = s * 3.2;
        ctx.globalAlpha = a * 0.75;
        ctx.drawImage(glowBlue, sx - g, sy - g, g * 2, g * 2);
        ctx.globalAlpha = a;
        ctx.fillStyle = '#eef7ff';
        ctx.fillRect(sx - s / 2, sy - s / 2, s, s);
      }
    }

    // --- Estrella con destello
    const ig = t - 4.8;
    if (ig > -0.5) {
      const k = f / Math.max(0.2, D - 0);
      const sx = cx;
      const sy = cy - (1.05 - ly) * k;
      const appear = easeOut((ig + 0.5) / 0.8);
      const flash = ig > 0 ? Math.exp(-ig * 2.2) : 0;
      const pulse = 0.88 + 0.12 * Math.sin(t * 3);
      const base = clamp(k * 0.075, 16, 56);

      // banda de luz horizontal
      ctx.globalAlpha = appear * (0.22 + flash * 0.5);
      ctx.drawImage(glowBlue, -W * 0.1, sy - base * 0.5, W * 1.2, base);
      ctx.globalAlpha = appear * (0.5 + flash * 0.5);
      ctx.drawImage(glowWhite, -W * 0.05, sy - 1.5 - flash * 2, W * 1.1, 3 + flash * 4);

      // halo
      const halo = base * (2.4 + flash * 6) * pulse;
      ctx.globalAlpha = appear * 0.85;
      ctx.drawImage(glowBlue, sx - halo, sy - halo, halo * 2, halo * 2);

      // rayos
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(t * 0.12);
      for (let i = 0; i < 4; i++) {
        const L = (i % 2 ? base * 1.1 : base * 2.6) * (1 + flash * 1.5) * pulse;
        ctx.globalAlpha = appear * (i % 2 ? 0.6 : 0.95);
        ctx.drawImage(glowWhite, -L, -1.6, L * 2, 3.2);
        ctx.rotate(Math.PI / 4);
      }
      ctx.restore();

      // núcleo
      const core = base * 0.7;
      ctx.globalAlpha = appear;
      ctx.drawImage(glowWhite, sx - core, sy - core, core * 2, core * 2);
    }

    // --- Chispas que estallan a los lados
    if (t > nextBurst) {
      spawnBurst(t);
      nextBurst = t + rand(1.2, 2.4);
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      const age = (t - b.born) / b.life;
      if (age >= 1) { bursts.splice(i, 1); continue; }
      const e = easeOut(age * 1.3);
      const alpha = Math.pow(1 - age, 1.5);
      if (age < 0.15) {
        const g = b.R * 0.9 * (1 - age / 0.15);
        ctx.globalAlpha = 0.8 * (1 - age / 0.15);
        ctx.drawImage(b.gold ? glowGold : glowWhite, b.x - g, b.y - g, g * 2, g * 2);
      }
      ctx.fillStyle = b.gold ? '#ffd98a' : '#dcefff';
      for (const p of b.parts) {
        const rr = b.R * e * p.v;
        const px = b.x + Math.cos(p.a) * rr;
        const py = b.y + Math.sin(p.a) * rr + age * 12;
        ctx.globalAlpha = alpha * (0.55 + 0.45 * Math.sin(t * 9 + p.tw));
        ctx.fillRect(px - 0.8, py - 0.8, 1.6, 1.6);
      }
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function play() {
    if (running && rafId) return;
    running = true;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }
  function pause() {
    running = false;
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  resize();
  window.addEventListener('resize', resize);
  rafId = requestAnimationFrame(frame);

  // Ahorra batería: pausa cuando el árbol no se ve
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      entries[0].isIntersecting ? play() : pause();
    }).observe(canvas);
  }
})();
