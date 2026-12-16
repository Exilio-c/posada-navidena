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
  if (C.evento) document.title = `Invitación · ${C.evento}`;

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

  // Invitado y pases desde el enlace (?invitado=Ana&pases=2)
  const params = new URLSearchParams(location.search);
  const guest = (params.get('invitado') || '').trim().slice(0, 60);
  const passes = parseInt(params.get('pases'), 10);
  if (guest) {
    const el = $('[data-guest]');
    el.textContent = guest;
    el.hidden = false;
  }
  if (passes > 0) {
    const el = $('[data-passes]');
    el.innerHTML = `Hemos reservado <strong>${passes}</strong> ${passes === 1 ? 'lugar' : 'lugares'} para ti`;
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
  const mapa = C.lugar?.mapa || `https://www.google.com/maps/search/?api=1&query=${enc(C.lugar?.direccion || '')}`;
  $('[data-map]').href = mapa;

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
  let msg = `¡Hola! ${guest ? `Somos ${guest} y c` : 'C'}onfirmo mi asistencia a la ${C.evento} del ${fechaTxt}.`;
  if (passes > 0) msg += ` Seremos ${passes}.`;
  $('[data-rsvp]').href = `https://wa.me/${String(C.whatsapp || '').replace(/\D/g, '')}?text=${enc(msg)}`;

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
        return { c, y };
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
      nodes.forEach((n) => n.c.classList.toggle('is-lit', pt.y >= n.y - 1 || lo >= len));
      endStar.classList.toggle('is-lit', lo >= len - 1);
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

  // Música opcional
  if (C.musica) {
    const btn = $('[data-music]');
    const audio = new Audio(C.musica);
    audio.loop = true;
    btn.hidden = false;
    btn.addEventListener('click', () => {
      if (audio.paused) { audio.play(); btn.classList.add('is-playing'); btn.setAttribute('aria-label', 'Pausar música'); }
      else { audio.pause(); btn.classList.remove('is-playing'); btn.setAttribute('aria-label', 'Reproducir música'); }
    });
  }
})();
