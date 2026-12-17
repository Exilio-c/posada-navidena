/* Llena la invitación con los datos de config.js */
(() => {
  const C = window.INVITACION || {};
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const get = (path) => path.split('.').reduce((o, k) => (o ? o[k] : undefined), C);
  const enc = encodeURIComponent;

  // Textos simples
  $$('[data-text]').forEach((el) => {
    const v = get(el.dataset.text);
    if (v) el.textContent = v;
  });
  if (C.evento && !window.INVITADO) document.title = `Invitación · ${C.evento}`;

  // Fecha
  const date = new Date(C.fecha);
  const valid = !isNaN(date);
  const fmt = (o) => new Intl.DateTimeFormat('es-MX', o).format(date);
  if (valid) {
    $('[data-weekday]').textContent = fmt({ weekday: 'long' });
    $('[data-day]').textContent = fmt({ day: 'numeric' });
    $('[data-month]').textContent = fmt({ month: 'long' });
    $('[data-year]').textContent = fmt({ year: 'numeric' });
    $('[data-time]').textContent = fmt({ hour: 'numeric', minute: '2-digit', hour12: true });
  }

  // Invitado y pases: de su página propia (/susi/) o del enlace (?invitado=Ana&pases=2)
  const params = new URLSearchParams(location.search);
  const G = window.INVITADO || {};
  const guest = String(G.nombre || params.get('invitado') || '').trim().slice(0, 60);
  const passes = parseInt(G.pases || params.get('pases'), 10);
  // Familia o grupo ("Familia de Gloria", "Los Pérez"): los textos van en plural
  // También grupos de amigos ("Friends de Zidi", "Amigos de…")
  const isGroup = (n) => /^(familia|los |las |amig[oa]s\b|friends\b)/i.test(n);
  const article = (n) => (/^familia/i.test(n) ? 'la ' : /^(amigos|friends)\b/i.test(n) ? 'los ' : /^amigas\b/i.test(n) ? 'las ' : '');
  const family = isGroup(guest);
  if (guest) {
    const el = $('[data-guest]');
    el.textContent = guest;
    el.hidden = false;
  }
  // Sobre de entrada: al tocar "Abrir invitación" se quita, empieza la música
  // (ese toque es el permiso que piden los celulares) y arranca el árbol
  const gate = $('[data-gate]');
  if (gate) {
    // siempre se abre desde el principio (el árbol), aunque recarguen la página
    const top = () => scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    top();
    addEventListener('load', top, { once: true });
    if (valid) {
      const d = fmt({ weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
      const h = fmt({ hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s*a\.?\s*m\.?/i, ' am').replace(/\s*p\.?\s*m\.?/i, ' pm');
      $('[data-gate-date]').textContent = `${d.charAt(0).toUpperCase() + d.slice(1)} · ${h}`;
    }
    if (guest) {
      const to = $('[data-gate-to]');
      to.textContent = `Para ${guest}`;
      to.hidden = false;
    }
    $('[data-gate-open]').addEventListener('click', () => {
      top();
      gate.classList.add('is-open');
      document.documentElement.classList.remove('is-gated');
      document.dispatchEvent(new Event('invitacion:abierta'));
      setTimeout(() => gate.remove(), 1200);
    });
  }

  // Invitación abierta: no sabemos cuántos vienen, ellos lo eligen al confirmar.
  // Sin nombre (enlace general): además escriben quién confirma.
  const askName = !guest;
  const open = !!G.abierto || (askName && !(passes > 0));
  if (open) {
    const el = $('[data-passes]');
    el.textContent = family ? (/^familia/i.test(guest) ? 'Toda la familia es bienvenida' : 'Todos son bienvenidos') : askName ? 'Tú y los tuyos son bienvenidos' : 'Puedes venir con los tuyos';
    el.hidden = false;
  } else if (passes > 0) {
    const el = $('[data-passes]');
    el.innerHTML = `Hemos reservado <strong>${passes}</strong> ${passes === 1 ? 'lugar' : 'lugares'} para ${family ? 'ustedes' : 'ti'}`;
    el.hidden = false;
  }

  // Cuenta regresiva
  const cd = { d: $('[data-cd="d"]'), h: $('[data-cd="h"]'), m: $('[data-cd="m"]'), s: $('[data-cd="s"]') };
  const pad = (n) => String(n).padStart(2, '0');
  function tick() {
    if (!valid) return;
    const diff = date - Date.now();
    if (diff <= 0) {
      $('[data-countdown]').hidden = true;
      $('[data-today]').hidden = false;
      return;
    }
    const s = Math.floor(diff / 1000);
    cd.d.textContent = pad(Math.floor(s / 86400));
    cd.h.textContent = pad(Math.floor((s % 86400) / 3600));
    cd.m.textContent = pad(Math.floor((s % 3600) / 60));
    cd.s.textContent = pad(s % 60);
    setTimeout(tick, 1000 - (Date.now() % 1000));
  }
  tick();

  // Calendario de Google
  if (valid) {
    const end = new Date(date.getTime() + (C.duracionHoras || 4) * 3600000);
    const g = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
    const lugar = [C.lugar?.nombre, C.lugar?.direccion].filter(Boolean).join(', ');
    $('[data-calendar]').href =
      'https://calendar.google.com/calendar/render?action=TEMPLATE' +
      `&text=${enc(`${C.evento} · ${C.anfitriones}`)}` +
      `&dates=${g(date)}/${g(end)}` +
      `&details=${enc(C.mensaje || '')}` +
      `&location=${enc(lugar)}`;
  } else {
    $('[data-calendar]').hidden = true;
  }

  // Mapa
  const mapQuery = C.lugar?.ubicacionMapa || C.lugar?.direccion || '';
  const mapa = C.lugar?.mapa || `https://www.google.com/maps/search/?api=1&query=${enc(mapQuery)}`;
  $('[data-map]').href = mapa;
  // Mapa dentro de la invitación (se carga solo cuando llegas a esa parte)
  const embed = $('[data-map-embed]');
  if (embed && mapQuery) {
    embed.src = `https://maps.google.com/maps?q=${enc(mapQuery)}&z=16&hl=es&output=embed`;
  } else if (embed) {
    embed.parentElement.hidden = true;
  }

  // Notas
  const notes = Array.isArray(C.notas) ? C.notas.filter(Boolean) : [];
  if (notes.length) {
    const ul = $('[data-notes]');
    notes.forEach((n) => {
      const li = document.createElement('li');
      li.textContent = n;
      ul.appendChild(li);
    });
  } else {
    $('[data-notes-wrap]').hidden = true;
  }

  // WhatsApp
  const fechaTxt = valid ? fmt({ day: 'numeric', month: 'long' }) : '';
  // Una persona: "Soy Litzy y confirmo mi…"; una familia: "Somos la Familia de Gloria y confirmamos nuestra…"
  const nameInput = $('[data-name]');
  const who = () => guest || (askName && nameInput ? nameInput.value.trim().slice(0, 60) : '');
  const rsvp = (n) => {
    const nombre = who();
    const fam = isGroup(nombre);  // también si escriben "Familia Pérez"
    const quien = !nombre ? '' : fam ? `Somos ${article(nombre)}${nombre} y c` : `Soy ${nombre} y c`;
    let msg = `¡Hola! ${quien || 'C'}${fam ? 'onfirmamos nuestra' : 'onfirmo mi'} asistencia a la ${C.evento} del ${fechaTxt}.`;
    if (n > 1) msg += ` Seremos ${n}.`;
    $('[data-rsvp]').href = `https://wa.me/${String(C.whatsapp || '').replace(/\D/g, '')}?text=${enc(msg)}`;
  };
  if (open) {
    // Selector "¿Cuántos vienen?": el número elegido va en el mensaje de WhatsApp
    const box = $('[data-count]');
    const num = $('[data-count-num]');
    const minus = $('[data-count-minus]');
    let n = askName ? 1 : 2;
    if (askName) {
      $('[data-name-wrap]').hidden = false;
      $('[data-count-hint]').innerHTML = 'Escribe tu nombre, elige cuántos vienen y toca <em>Confirmar</em>';
      nameInput.addEventListener('input', () => { nameInput.classList.remove('is-missing'); rsvp(n); });
      // Sin nombre no se confirma: así siempre sabemos quién viene
      $('[data-rsvp]').addEventListener('click', (e) => {
        if (who()) return;
        e.preventDefault();
        nameInput.classList.remove('is-missing'); void nameInput.offsetWidth; nameInput.classList.add('is-missing');
        nameInput.focus();
      });
    }
    const set = (v) => {
      n = Math.min(40, Math.max(1, v));
      num.textContent = n;
      minus.disabled = n <= 1;
      num.classList.remove('is-bump'); void num.offsetWidth; num.classList.add('is-bump');
      rsvp(n);
    };
    minus.addEventListener('click', () => set(n - 1));
    $('[data-count-plus]').addEventListener('click', () => set(n + 1));
    box.hidden = false;
    set(n);
  } else {
    rsvp(passes);
  }

  // Aparición al hacer scroll
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
      }),
      { threshold: 0.15 }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-visible'));
  }

  // Polvo dorado: motas que flotan a distintas profundidades y chispas del hilo
  const fx = (() => {
    const cv = $('.dust');
    const reduceFx = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const noop = { emit() {}, burst() {} };
    if (!cv || reduceFx) return noop;
    const ctx = cv.getContext('2d');
    if (!ctx) return noop;

    // brillo redondo pre-dibujado (mucho más rápido que dibujar degradados cada vez)
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const sg = sprite.getContext('2d');
    const grad = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,250,235,1)');
    grad.addColorStop(0.18, 'rgba(255,220,150,0.85)');
    grad.addColorStop(0.45, 'rgba(240,170,80,0.25)');
    grad.addColorStop(1, 'rgba(230,150,60,0)');
    sg.fillStyle = grad;
    sg.fillRect(0, 0, 64, 64);

    let W = 0, H = 0, dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    addEventListener('resize', resize);

    const rnd = (a, b) => a + Math.random() * (b - a);
    const motes = Array.from({ length: W < 700 ? 55 : 90 }, () => ({
      x: rnd(0, W), y: rnd(0, H),
      z: rnd(0.15, 1),            // profundidad: las cercanas son más grandes y se mueven más
      vy: rnd(-0.25, -0.06),
      ph: rnd(0, 6.28), sp: rnd(0.6, 1.8),
    }));
    const sparks = [];

    const emit = (x, y, n) => {
      for (let i = 0; i < n && sparks.length < 260; i++) {
        const a = rnd(0, 6.28), v = rnd(0.3, 1.6);
        sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.3, life: 0, max: rnd(0.5, 1.2), s: rnd(3, 7) });
      }
    };
    const burst = (x, y, n = 28, power = 3) => {
      for (let i = 0; i < n && sparks.length < 260; i++) {
        const a = (i / n) * 6.28 + rnd(-0.15, 0.15), v = rnd(0.5, 1) * power;
        sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rnd(0.7, 1.4), s: rnd(4, 9) });
      }
    };

    let lastScroll = scrollY, active = false, raf = 0, t0 = performance.now();
    const loop = (now) => {
      raf = active ? requestAnimationFrame(loop) : 0;
      const dt = Math.min((now - t0) / 1000, 0.05); t0 = now;
      const dScroll = scrollY - lastScroll; lastScroll = scrollY;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      const t = now / 1000;
      for (const m of motes) {
        m.y += m.vy * (0.4 + m.z) - dScroll * m.z * 0.35;
        m.x += Math.sin(t * 0.4 + m.ph) * 0.12 * m.z;
        if (m.y < -20) { m.y = H + 20; m.x = rnd(0, W); }
        if (m.y > H + 20) { m.y = -20; m.x = rnd(0, W); }
        const tw = 0.55 + 0.45 * Math.sin(t * m.sp + m.ph);
        const size = 3 + m.z * 9;
        ctx.globalAlpha = (0.12 + 0.5 * m.z) * tw;
        ctx.drawImage(sprite, m.x - size / 2, m.y - size / 2, size, size);
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life += dt;
        if (p.life > p.max) { sparks.splice(i, 1); continue; }
        p.vx *= 0.96; p.vy = p.vy * 0.96 + 0.035;
        p.x += p.vx; p.y += p.vy - dScroll;
        const k = 1 - p.life / p.max;
        const size = p.s * (0.5 + k);
        ctx.globalAlpha = k * k;
        ctx.drawImage(sprite, p.x - size / 2, p.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    };
    const setActive = (on) => {
      if (on === active) return;
      active = on;
      if (on) { t0 = performance.now(); lastScroll = scrollY; raf = requestAnimationFrame(loop); }
      else { cancelAnimationFrame(raf); ctx.clearRect(0, 0, W, H); }
    };
    // solo trabaja cuando la invitación está en pantalla (la portada tiene su propia animación)
    const storyEl = $('.story');
    if ('IntersectionObserver' in window && storyEl) {
      new IntersectionObserver((e) => setActive(e[0].isIntersecting && !document.hidden)).observe(storyEl);
    } else setActive(true);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) setActive(false);
      else if (storyEl.getBoundingClientRect().top < innerHeight) setActive(true);
    });
    return { emit, burst };
  })();

  // Hilo de luz: baja desde la estrella, pasa por cada capítulo y termina en el sello
  const story = $('.story');
  const svg = $('.thread');
  if (story && svg) {
    const NS = 'http://www.w3.org/2000/svg';
    const base = svg.querySelector('.thread__base');
    const halo = svg.querySelector('.thread__halo');
    const line = svg.querySelector('.thread__line');
    const spark = svg.querySelector('.thread__spark');
    const sparkHalo = svg.querySelector('.thread__spark-halo');
    const nodesG = svg.querySelector('.thread__nodes');
    const endStar = $('[data-end]');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let len = 0;
    let nodes = [];
    let endY = 0;
    let lastLo = 0;

    // posición sin contar las animaciones de aparición (offsetTop ignora transform)
    const offset = (el) => {
      let x = 0, y = 0;
      while (el && el !== story) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
      return { x, y };
    };

    const build = () => {
      const W = story.clientWidth;
      const H = story.offsetHeight;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.style.height = `${H}px`;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const rail = parseFloat(getComputedStyle(story).getPropertyValue('--rail')) * rem;
      const first = $('.chapter');
      const x0 = offset(first).x + rail;
      const cx = W / 2;
      const ys = [...story.querySelectorAll('[data-node]')].map((n) => offset(n).y + n.offsetHeight / 2);
      const star = offset(endStar);
      const sx = star.x + endStar.getBoundingClientRect().width / 2;
      endY = star.y - 6;
      const y0 = ys[0];
      const chapters = story.querySelectorAll('.chapter');
      const last = chapters[chapters.length - 1];
      const yA = offset(last).y + last.offsetHeight - 10;
      const d = `M ${cx} 0 C ${cx} ${y0 * 0.55} ${x0} ${y0 * 0.3} ${x0} ${y0} ` +
        `L ${x0} ${yA} C ${x0} ${yA + (endY - yA) * 0.6} ${sx} ${yA + (endY - yA) * 0.4} ${sx} ${endY}`;
      [base, halo, line].forEach((p) => p.setAttribute('d', d));
      len = line.getTotalLength();
      [halo, line].forEach((p) => { p.style.strokeDasharray = `${len} ${len}`; });
      nodesG.textContent = '';
      nodes = ys.map((y) => {
        const c = document.createElementNS(NS, 'circle');
        c.setAttribute('cx', x0);
        c.setAttribute('cy', y);
        c.setAttribute('r', 2.5);
        nodesG.appendChild(c);
        return { c, y, lit: false };
      });
      update();
    };

    let ticking = false;
    const update = () => {
      ticking = false;
      if (!len) return;
      const r = story.getBoundingClientRect();
      const tipY = reduce ? Infinity : innerHeight * 0.62 - r.top;
      // busca qué largo del camino llega hasta tipY (el camino siempre baja)
      let lo = 0, hi = len;
      if (tipY >= endY) lo = len;
      else if (tipY > 0) {
        for (let i = 0; i < 18; i++) {
          const mid = (lo + hi) / 2;
          if (line.getPointAtLength(mid).y < tipY) lo = mid; else hi = mid;
        }
      }
      const off = len - lo;
      halo.style.strokeDashoffset = off;
      line.style.strokeDashoffset = off;
      const pt = line.getPointAtLength(lo);
      const show = lo > 1 && lo < len - 1 ? 1 : 0;
      [spark, sparkHalo].forEach((el) => {
        el.setAttribute('cx', pt.x);
        el.setAttribute('cy', pt.y);
        el.style.opacity = show;
      });
      const sr = svg.getBoundingClientRect();
      const moved = Math.abs(lo - lastLo);
      if (show && moved > 0.5) fx.emit(sr.left + pt.x, sr.top + pt.y, Math.min(8, Math.ceil(moved / 7)));
      lastLo = lo;
      nodes.forEach((n) => {
        const lit = pt.y >= n.y - 1 || lo >= len;
        if (lit && !n.lit) fx.burst(sr.left + Number(n.c.getAttribute('cx')), sr.top + n.y, 22, 2.4);
        n.lit = lit;
        n.c.classList.toggle('is-lit', lit);
      });
      const endLit = lo >= len - 1;
      if (endLit && !endStar.classList.contains('is-lit')) {
        const er = endStar.getBoundingClientRect();
        fx.burst(er.left + er.width / 2, er.top + er.height / 2, 46, 4.2);
      }
      endStar.classList.toggle('is-lit', endLit);
    };
    const onScroll = () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    };

    build();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', build);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
    if ('ResizeObserver' in window) new ResizeObserver(build).observe(story);
  }

  // Música desde YouTube, en automático: intenta sonar al abrir la invitación y, si el
  // celular no lo deja (casi siempre lo bloquean), arranca con el primer toque en cualquier parte.
  // El botón de la nota sirve para pausar o volver a poner la música.
  if (!C.musica && C.musicaYoutube) {
    const btn = $('[data-music]');
    const id = String(C.musicaYoutube).trim();
    let player = null, ready = false, want = true, userOff = false;
    const mark = (on) => {
      btn.classList.toggle('is-playing', on);
      btn.setAttribute('aria-label', on ? 'Pausar música' : 'Reproducir música');
    };
    const play = () => { if (!ready) return; player.unMute(); player.setVolume(80); player.playVideo(); };
    const host = document.createElement('div');
    host.className = 'yt-audio';
    host.setAttribute('aria-hidden', 'true');
    host.innerHTML = '<div id="ytAudio"></div>';
    document.body.appendChild(host);
    window.onYouTubeIframeAPIReady = () => {
      player = new YT.Player('ytAudio', {
        width: 200, height: 200, videoId: id,
        playerVars: { autoplay: 0, controls: 0, loop: 1, playlist: id, playsinline: 1, rel: 0, disablekb: 1, fs: 0, iv_load_policy: 3 },
        events: {
          onReady: () => { ready = true; if (want) play(); },
          onStateChange: (e) => {
            if (e.data === YT.PlayerState.PLAYING) {
              const sounding = !player.isMuted();
              mark(sounding);
              if (sounding) off();  // ya suena: dejamos de escuchar los toques
            }
            else if (e.data === YT.PlayerState.PAUSED) mark(false);
            else if (e.data === YT.PlayerState.ENDED) player.playVideo();
          },
          onError: () => { btn.hidden = true; off(); },
        },
      });
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);

    // Primer toque, clic o tecla en cualquier parte de la página: arranca la música
    const kick = (e) => {
      if (btn.contains(e.target)) return;  // el botón se encarga solo
      if (userOff) return off();
      want = true;
      play();  // si aún no carga, sonará en cuanto esté lista
    };
    const evs = ['pointerup', 'touchend', 'click', 'keydown'];
    const off = () => evs.forEach((t) => removeEventListener(t, kick, true));
    evs.forEach((t) => addEventListener(t, kick, { capture: true, passive: true }));

    btn.hidden = false;
    btn.addEventListener('click', () => {
      off();
      const on = btn.classList.contains('is-playing');
      want = !on;
      userOff = on;  // si la pausaron a propósito, no vuelve a sonar sola
      mark(want);
      if (!ready) return;  // aún cargando: suena en cuanto esté lista
      if (want) {
        play();
        // Si el celular no deja sonar, el botón vuelve a "apagado" en vez de mentir
        setTimeout(() => { if (want && player.getPlayerState() !== YT.PlayerState.PLAYING) mark(false); }, 4000);
      } else player.pauseVideo();
    });
  }

  // Música opcional (archivo .mp3 en la carpeta)
  if (C.musica) {
    const btn = $('[data-music]');
    const audio = new Audio((window.INVITADO ? '../' : '') + C.musica);
    audio.loop = true;
    btn.hidden = false;
    btn.addEventListener('click', () => {
      if (audio.paused) { audio.play(); btn.classList.add('is-playing'); btn.setAttribute('aria-label', 'Pausar música'); }
      else { audio.pause(); btn.classList.remove('is-playing'); btn.setAttribute('aria-label', 'Reproducir música'); }
    });
  }
})();
