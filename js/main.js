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
