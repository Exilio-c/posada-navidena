/* Árbol de Navidad en WebGL (usa la tarjeta gráfica).
   - Ramas procedurales: cada rama tiene ramitas y agujas con escarcha
   - Esferas 3D con reflejos, luces que parpadean, espirales de luz
   - Resplandor (bloom), estrella con destello, desenfoque de cámara, nieve
   Si el navegador no soporta WebGL, carga js/tree.js (versión 2D). */
(() => {
  'use strict';
  const canvas = document.getElementById('tree');
  if (!canvas) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const here = (document.currentScript && document.currentScript.src) || 'js/tree-gl.js';
  // Mientras el sobre de entrada está cerrado, el árbol espera (así su intro se ve completa)
  let gated = document.documentElement.classList.contains('is-gated');
  const FW_N = 12; // fuegos artificiales simultáneos como máximo

  function fallback() {
    const fresh = canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    const s = document.createElement('script');
    s.src = here.replace(/tree-gl\.js(\?.*)?$/, 'tree.js');
    document.body.appendChild(s);
  }

  const gl = canvas.getContext('webgl', {
    antialias: false, alpha: false, depth: false, stencil: false,
    premultipliedAlpha: false, powerPreference: 'high-performance',
  });
  if (!gl) { fallback(); return; }

  /* ------------------------------------------------------------------ */
  /* Shaders                                                             */
  /* ------------------------------------------------------------------ */
  const HP = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';

  const PROJECT = `
    vec4 project(vec3 q, out float d, out float k) {
      d = u_D - q.z;
      k = u_f / max(d, 0.0001);
      vec2 s = u_center + vec2(q.x, -(q.y - u_ly)) * k;
      return vec4(s.x / u_res.x * 2.0 - 1.0, 1.0 - s.y / u_res.y * 2.0, clamp(d / 8.0, 0.0, 1.0) * 2.0 - 1.0, 1.0);
    }`;

  const POINTS_VS = `
    precision highp float;
    #define FW_N ${FW_N}
    attribute vec3 a_pos;
    attribute vec3 a_col;
    attribute float a_size;
    attribute float a_seed;
    attribute float a_kind;
    attribute float a_param;
    uniform vec2 u_res, u_center;
    uniform float u_f, u_D, u_ly, u_rot, u_time, u_reveal, u_fade, u_dpr, u_maxPt, u_focus, u_burstStart, u_kRef, u_fwI,
                  u_build, u_lines, u_travel, u_speed, u_spaceF, u_spaceI;
    uniform vec2 u_vp;
    uniform vec4 u_fwA[FW_N], u_fwB[FW_N], u_fwC[FW_N];
    varying vec3 v_col;
    varying float v_alpha, v_kind, v_soft;
    float hash(float n) { return fract(sin(n) * 43758.5453123); }
    ${PROJECT}
    void main() {
      float kind = a_kind;
      vec3 col = a_col;
      float alpha = 1.0;
      float size = a_size;
      vec3 q;
      float cs = cos(u_rot), sn = sin(u_rot);
      gl_PointSize = 0.0;
      v_alpha = 0.0; v_col = col; v_kind = kind; v_soft = 0.0;

      if (kind > 5.5) {
        /* universo: estrellas en 3D que pasan junto a la cámara durante el viaje */
        float z = mod(a_pos.z - u_travel, 20.0) + 0.12;
        if (u_lines > 0.5 && a_param > 0.5) z += u_speed * 0.06;     /* cola de la estela */
        vec2 off = a_pos.xy / z * u_spaceF;
        vec2 sp = vec2(u_vp.x + off.x, u_vp.y - off.y);
        float tw = 0.7 + 0.3 * sin(u_time * (0.8 + a_seed * 3.0) + a_seed * 40.0);
        float al = a_size * smoothstep(20.0, 15.0, z) * smoothstep(0.12, 0.6, z) * tw * u_spaceI;
        if (u_lines > 0.5) al *= clamp(u_speed / 6.0, 0.0, 1.0) * 1.1;
        gl_Position = vec4(sp.x / u_res.x * 2.0 - 1.0, 1.0 - sp.y / u_res.y * 2.0, 0.9995, 1.0);
        gl_PointSize = clamp((1.2 + a_size) * 2.6 / sqrt(z), 1.4, 5.0) * u_dpr;
        v_col = col;
        v_alpha = al;
        v_soft = 0.0;
        return;
      }
      if (kind > 4.5) {
        /* fuegos artificiales: cada grupo lo programa JS (posición, inicio, tipo, colores) */
        float slot = floor(a_param / 8.0 + 0.01);
        float lag = a_param - slot * 8.0;
        int si = int(slot + 0.5);
        vec4 A = u_fwA[si];   /* x, y (pantalla), inicio, tipo */
        vec4 B = u_fwB[si];   /* color 1, radio */
        vec4 C = u_fwC[si];   /* color 2, subida */
        float lt = u_time - A.z;
        if (A.z < 0.0 || lt < 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
        float type = A.w;
        float L = C.w;
        float big = max(u_res.x, u_res.y);
        vec2 toN = 2.0 / u_res;
        float bh = fract(A.z * 13.17 + slot * 0.37);
        vec2 ndc;
        float sz, al;
        vec3 cc;
        float soft = 0.45;
        if (lag > 6.5) {
          /* cohete: cabeza brillante, estela y chispitas que caen */
          float j = a_pos.x;
          float p = lt - j * 0.3;
          if (p < 0.0 || lt > L) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
          float u = p / L;
          float x0 = A.x + (bh - 0.5) * 0.3;
          ndc = vec2(mix(x0, A.x, u) + sin(u * 10.0 + bh * 6.0) * 0.006,
                     mix(-1.05, A.y, 1.0 - (1.0 - u) * (1.0 - u)));
          ndc.y -= j * j * 0.05 * (0.5 + hash(a_seed * 5.0));
          ndc.x += (hash(a_seed * 7.0) - 0.5) * 0.03 * j;
          al = (1.0 - j) * 0.8 * (0.55 + 0.45 * step(0.4, hash(floor(u_time * 25.0) + a_seed * 50.0)));
          sz = 2.6 * (1.0 - j * 0.6);
          cc = vec3(1.0, 0.8, 0.5) * 1.4;
          soft = 0.2;
        } else {
          vec3 pd = a_pos;                 /* dirección principal (esfera) */
          vec3 cd = a_col;                 /* dirección secundaria */
          vec3 dir = normalize(pd + cd * 0.3);
          float life = 2.4, grav = 0.03, lagDt = 0.024, drag = 3.4, rad = 1.0;
          vec3 c1 = B.rgb, c2 = C.rgb;
          cc = c1;
          float R = B.w * big;
          float tau0 = lt - L;
          if (type < 0.5) {                          /* 0 peonía: cambia de color */
          } else if (type < 1.5) {                   /* 1 saturno: anillo inclinado + núcleo */
            if (a_size > 0.5) {
              vec2 d2 = normalize(pd.xy + 1e-4);
              float tilt = 0.9 + bh * 0.5, rot = bh * 6.2831;
              vec2 e2 = vec2(d2.x, d2.y * cos(tilt));
              dir = vec3(e2.x * cos(rot) - e2.y * sin(rot), e2.x * sin(rot) + e2.y * cos(rot), 0.0);
            } else { rad = 0.42; cc = c2; }
          } else if (type < 2.5) {                   /* 2 sauce dorado: cae lento y largo */
            life = 3.9; grav = 0.11; lagDt = 0.06; drag = 2.2;
          } else if (type < 3.5) {                   /* 3 crossette: cada chispa se divide en cruz */
            life = 2.9; dir = pd; lagDt = 0.03;
          } else if (type < 4.5) {                   /* 4 crisantemo con crepitar */
            life = 2.7; lagDt = 0.036;
          } else if (type < 5.5) {                   /* 5 palmera: pocos brazos gruesos */
            if (hash(a_seed * 3.3) > 0.14) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
            life = 3.1; grav = 0.08; lagDt = 0.05; drag = 2.6;
          } else if (type < 6.5) {                   /* 6 doble: esfera dentro de esfera */
            if (a_size > 0.5) { rad = 0.5; cc = c2; }
          } else {                                   /* 7 estrobo: chispas plateadas que parpadean */
            life = 2.9; drag = 2.8;
          }
          float tau = tau0 - lag * lagDt;
          if (tau < 0.0 || tau > life) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
          float e = 1.0 - exp(-tau * drag);
          vec2 off = dir.xy * R * rad * e * (0.88 + 0.12 * hash(a_seed * 91.0));
          if (type > 2.5 && type < 3.5) {
            float ts = 0.55;
            float e1 = 1.0 - exp(-min(tau, ts) * drag);
            off = pd.xy * R * 0.62 * e1;
            if (tau > ts) {
              float e2 = 1.0 - exp(-(tau - ts) * 3.0);
              off += cd.xy * R * 0.32 * e2;
              cc = c2;
            }
          }
          off.y -= big * grav * tau * tau;
          ndc = A.xy + off * toN;
          float k = tau / life;
          al = pow(1.0 - k, 1.3) * pow(1.0 - lag / 7.0, 1.6) * mix(0.15, 1.0, smoothstep(0.0, 0.25, tau));
          sz = 2.4 - lag * 0.22;
          if (type < 0.5) cc = mix(c1, c2, smoothstep(0.38, 0.55, k));
          if (type > 2.5 && type < 3.5 && tau < 0.55) al *= 0.35;
          if (type > 1.5 && type < 2.5) al *= 0.75 + 0.25 * step(0.3, hash(floor(u_time * 16.0) + a_seed * 77.0));
          if (type > 3.5 && type < 4.5 && k > 0.55) {
            float pop = step(0.62, hash(floor(u_time * 20.0) + a_seed * 131.0));
            al *= 0.25 + 1.6 * pop;
            sz *= 0.8 + 0.7 * pop;
            cc = mix(cc, vec3(1.0, 0.96, 0.85), pop * 0.7);
          }
          if (type > 4.5 && type < 5.5) sz *= 1.7;
          if (type > 6.5) {
            float on = step(0.68, hash(floor(u_time * 14.0 + a_seed * 30.0) + a_seed));
            al *= 0.15 + 2.2 * on;
            sz *= 0.85;
          }
          cc = mix(vec3(1.0, 0.95, 0.85) * 1.3, cc * 1.35, smoothstep(0.0, 0.25, tau));
        }
        gl_Position = vec4(ndc, 0.999, 1.0);
        gl_PointSize = clamp(sz * 1.6 * u_dpr, 1.0, u_maxPt);
        v_col = cc;
        v_alpha = al * 0.8;
        v_soft = soft;
        return;
      } else {
        vec3 p = a_pos;
        if (kind > 2.5 && kind < 3.5) {
          /* nieve */
          p.y = mod(p.y - u_time * a_param + 0.6, 2.6) - 0.6;
          p.x += sin(u_time * 0.6 + a_seed * 6.2831) * 0.025;
          p.z += cos(u_time * 0.5 + a_seed * 4.0) * 0.02;
        }
        if (kind < 1.5) {
          /* el árbol se forma de arriba hacia abajo con polvo que cae de la estrella */
          float th = (1.1 - a_pos.y) * 0.72 + hash(a_seed * 17.0) * 0.22;
          float prog = clamp((u_build - th) / 0.45, 0.0, 1.0);
          if (prog <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
          if (u_lines > 0.5) {
            alpha *= smoothstep(0.6, 1.0, prog);
          } else {
            /* cae desde la estrella girando en espiral alrededor del árbol hasta su lugar */
            float e = 1.0 - pow(1.0 - prog, 2.4);
            float rf = length(p.xz);
            float af = atan(p.z, p.x);
            float spin = (5.5 + 2.5 * hash(a_seed * 4.7)) * (1.0 - e);
            float rr = rf * e + sin(e * 3.14159) * (0.16 + 0.1 * hash(a_seed * 8.3));
            float yy = mix(1.085, p.y, 1.0 - pow(1.0 - e, 1.6));
            p = vec3(cos(af + spin) * rr, yy, sin(af + spin) * rr);
            float fly = sin(prog * 3.14159);
            alpha *= 1.0 + 2.6 * fly;
            col = mix(col, vec3(1.0, 0.8, 0.45) * 1.5, fly * 0.7);
          }
        }
        if (kind > 3.5) {
          q = p + vec3(sin(u_time * 0.05 + a_seed * 9.0) * 0.08, 0.0, 0.0);
        } else {
          q = vec3(p.x * cs - p.z * sn, p.y, p.x * sn + p.z * cs);
        }
      }

      float d, k;
      vec4 pos = project(q, d, k);
      if (d < 0.06) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }

      float front = clamp(0.5 + 0.5 * q.z / 0.42, 0.0, 1.0);
      float soft = 0.0;

      if (kind < 0.5) {
        /* agujas */
        alpha *= (0.2 + 0.8 * front) * (0.82 + 0.18 * sin(u_time * 1.6 + a_seed * 50.0));
        /* al alejarse, más trazos caen en el mismo píxel: se compensa para no quemar el blanco */
        alpha *= clamp(k * u_dpr / u_kRef, 0.12, 1.0);
        if (a_param > 0.5) {
          float sp = pow(0.5 + 0.5 * sin(u_time * (1.8 + a_seed * 3.0) + a_seed * 70.0), 8.0);
          alpha *= 0.7 + 3.4 * sp;
          size *= 1.0 + 1.1 * sp;
        }
      } else if (kind < 1.5) {
        /* lucecitas */
        float tw = 0.5 + 0.5 * sin(u_time * (1.1 + a_seed * 2.6) + a_seed * 90.0);
        alpha *= (0.3 + 0.7 * front) * (0.15 + 0.85 * tw * tw);
        size *= 0.7 + 0.6 * tw;
      } else if (kind < 2.5) {
        /* espirales */
        if (a_param > u_reveal) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
        float pulse = pow(0.5 + 0.5 * sin(a_param * 120.0 - u_time * 5.0), 10.0);
        float head = u_reveal < 1.0 ? max(0.0, 1.0 - (u_reveal - a_param) * 26.0) : 0.0;
        float fr = clamp(0.5 + 0.5 * q.z / 0.55, 0.0, 1.0);
        alpha = (0.28 + 0.72 * fr) * (0.55 + 0.8 * pulse + 2.2 * head);
        size *= 1.0 + 1.8 * head + 0.6 * pulse;
      } else if (kind < 3.5) {
        alpha = 0.5 * u_fade;
        soft = 0.7;
      } else if (kind < 4.5) {
        /* destellos desenfocados del fondo */
        alpha = 0.5 + 0.5 * sin(u_time * 0.35 + a_seed * 20.0);
        soft = 1.0;
      }

      /* desenfoque: lo que está lejos del foco crece y se vuelve suave */
      float blur = 0.0;
      if (kind < 3.5) blur = clamp(abs(d - u_focus) * 1.1 - 0.22, 0.0, 6.0);
      float raw = size * k * u_dpr * (1.0 + blur * 1.6);
      alpha *= min(1.0, raw * raw) / (1.0 + blur * blur * 2.8);
      soft = max(soft, clamp(blur * 1.5, 0.0, 1.0));
      alpha *= smoothstep(0.06, 0.32, d);

      gl_Position = pos;
      gl_PointSize = clamp(raw, 1.0, u_maxPt);
      v_col = col;
      v_alpha = alpha;
      v_soft = soft;
    }`;

  const POINTS_FS = HP + `
    varying vec3 v_col;
    varying float v_alpha, v_kind, v_soft;
    void main() {
      vec2 c = gl_PointCoord * 2.0 - 1.0;
      float r2 = dot(c, c);
      if (r2 > 1.0) discard;
      float a;
      if ((v_kind > 0.5 && v_kind < 2.5 || v_kind > 5.5) && v_soft < 0.5) {
        a = exp(-r2 * 14.0) * 1.7 + exp(-r2 * 3.2) * 0.32;
      } else {
        float sharp = 1.0 - smoothstep(0.45, 1.0, sqrt(r2));
        float soft = exp(-r2 * 3.0) * (1.0 - r2);
        a = mix(sharp, soft, v_soft);
      }
      gl_FragColor = vec4(v_col * a * v_alpha, 0.0);
    }`;

  const LINES_FS = HP + `
    varying vec3 v_col;
    varying float v_alpha, v_kind, v_soft;
    void main() { gl_FragColor = vec4(v_col * v_alpha * 0.85, 0.0); }`;

  const ORN_VS = `
    precision highp float;
    attribute vec3 a_pos;
    attribute vec3 a_col;
    attribute float a_size;
    attribute float a_seed;
    uniform vec2 u_res, u_center;
    uniform float u_f, u_D, u_ly, u_rot, u_dpr, u_maxPt, u_fade, u_time, u_build;
    float hash(float n) { return fract(sin(n) * 43758.5453123); }
    varying vec3 v_col;
    varying float v_light, v_seed, v_alpha;
    ${PROJECT}
    void main() {
      float cs = cos(u_rot), sn = sin(u_rot);
      vec3 p = a_pos;
      p.x += sin(u_time * 1.2 + a_seed * 20.0) * 0.0012;
      vec3 q = vec3(p.x * cs - p.z * sn, p.y, p.x * sn + p.z * cs);
      float d, k;
      vec4 pos = project(q, d, k);
      v_col = a_col; v_seed = a_seed;
      v_light = 0.45 + 0.55 * clamp(0.5 + 0.5 * q.z / 0.42, 0.0, 1.0);
      v_alpha = smoothstep(0.1, 0.4, d);
      if (d < 0.1) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
      gl_Position = pos;
      float th = (1.1 - a_pos.y) * 0.72 + hash(a_seed * 17.0) * 0.22 + 0.4;
      float pop = clamp((u_build - th) / 0.22, 0.0, 1.0);
      pop = pop * pop * (3.0 - 2.0 * pop);
      if (pop <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
      gl_PointSize = clamp(2.0 * a_size * k * u_dpr * pop, 1.0, u_maxPt);
    }`;

  const ORN_FS = HP + `
    varying vec3 v_col;
    varying float v_light, v_seed, v_alpha;
    uniform float u_time;
    void main() {
      vec2 c = gl_PointCoord * 2.0 - 1.0;
      c.y = -c.y;
      float r2 = dot(c, c);
      if (r2 > 1.0) discard;
      vec3 n = vec3(c, sqrt(1.0 - r2));
      vec3 L = normalize(vec3(-0.35, 0.8, 0.55));
      float diff = max(dot(n, L), 0.0);
      float spec = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 90.0);
      float spec2 = pow(max(dot(n, normalize(normalize(vec3(0.75, -0.3, 0.5)) + vec3(0.0, 0.0, 1.0))), 0.0), 30.0);
      vec3 R = reflect(vec3(0.0, 0.0, -1.0), n);
      vec3 env = mix(vec3(0.015, 0.012, 0.01), vec3(0.75, 0.6, 0.38), smoothstep(-0.3, 0.9, R.y));
      float sp = sin(R.x * 21.0 + v_seed * 40.0 + u_time * 0.25) * sin(R.y * 17.0 + v_seed * 13.0);
      env += vec3(1.0) * smoothstep(0.82, 1.0, sp) * 0.8;
      float fres = pow(1.0 - n.z, 2.5);
      vec3 col = v_col * (0.1 + 0.7 * diff)
               + v_col * env * 1.1
               + vec3(1.0, 0.98, 0.94) * spec * 1.8
               + vec3(1.0, 0.85, 0.6) * spec2 * 0.25
               + vec3(1.0, 0.72, 0.38) * fres * 0.45;
      col *= v_light;
      float edge = 1.0 - smoothstep(0.82, 1.0, r2);
      gl_FragColor = vec4(col, edge * v_alpha);
    }`;

  const QUAD_VS = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() { v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }`;

  const BRIGHT_FS = HP + `
    uniform sampler2D u_tex;
    uniform vec2 u_texel;
    uniform float u_knee;
    varying vec2 v_uv;
    void main() {
      vec3 c = texture2D(u_tex, v_uv + u_texel * vec2(-1.0, -1.0)).rgb
             + texture2D(u_tex, v_uv + u_texel * vec2( 1.0, -1.0)).rgb
             + texture2D(u_tex, v_uv + u_texel * vec2(-1.0,  1.0)).rgb
             + texture2D(u_tex, v_uv + u_texel * vec2( 1.0,  1.0)).rgb;
      c *= 0.25;
      float l = max(c.r, max(c.g, c.b));
      c *= smoothstep(u_knee, u_knee + 0.35, l);
      gl_FragColor = vec4(c, 1.0);
    }`;

  const BLUR_FS = HP + `
    uniform sampler2D u_tex;
    uniform vec2 u_dir;
    varying vec2 v_uv;
    void main() {
      vec3 c = texture2D(u_tex, v_uv).rgb * 0.2270270270;
      c += texture2D(u_tex, v_uv + u_dir * 1.3846153846).rgb * 0.3162162162;
      c += texture2D(u_tex, v_uv - u_dir * 1.3846153846).rgb * 0.3162162162;
      c += texture2D(u_tex, v_uv + u_dir * 3.2307692308).rgb * 0.0702702703;
      c += texture2D(u_tex, v_uv - u_dir * 3.2307692308).rgb * 0.0702702703;
      gl_FragColor = vec4(c, 1.0);
    }`;

  const COMPOSITE_FS = HP + `
    uniform sampler2D u_scene, u_b1, u_b2;
    uniform vec2 u_res, u_star, u_glowC;
    uniform float u_starI, u_flash, u_time, u_starRot, u_bloom, u_intro, u_starSize, u_travel, u_nebI;
    uniform vec4 u_gals[3];
    uniform vec3 u_skyC;
    uniform vec3 u_skyP;
    varying vec2 v_uv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm5(vec2 p) {
      float s = 0.0, a = 0.5;
      for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
      return s;
    }
    float fbm3(vec2 p) {
      float s = 0.0, a = 0.5;
      for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
      return s / 0.875;
    }
    void main() {
      vec2 fc = gl_FragCoord.xy;
      float invH = 1.0 / u_res.y;

      /* fondo: cielo azul profundo con resplandor detrás del árbol */
      vec2 bp = (fc - u_glowC) * invH;
      vec2 be = bp * vec2(1.0, 0.75);
      float g = exp(-dot(be, be) * 2.4);
      float vy = v_uv.y;
      vec3 bg = mix(vec3(0.002, 0.003, 0.008), vec3(0.016, 0.02, 0.045), smoothstep(0.0, 1.0, vy)) * (0.35 + 0.65 * u_intro);
      bg = mix(bg, vec3(0.035, 0.04, 0.075), g * 0.8);
      /* neblina cálida muy suave detrás del árbol y en el horizonte */
      bg += vec3(0.075, 0.045, 0.018) * exp(-dot(bp, bp) * 3.2) * u_intro;
      bg += vec3(0.03, 0.018, 0.008) * exp(-pow((vy - 0.18) * 4.0, 2.0)) * u_intro;

      vec2 np = (fc - u_star) * invH;

      /* Vía Láctea: franja diagonal lejana con polvo oscuro y miles de estrellitas */
      if (u_nebI > 0.001) {
        float zm = exp(-u_travel * 0.012);
        vec2 mw = mat2(0.84, 0.54, -0.54, 0.84) * (np * zm) + vec2(0.0, 0.18);
        float wob = (fbm3(vec2(mw.x * 2.0, 1.3)) - 0.5) * 0.18;
        float v = mw.y + wob;
        float band = exp(-v * v * 18.0);
        float cl = fbm3(mw * vec2(3.0, 6.0) + 1.7);
        vec3 mwc = mix(vec3(0.16, 0.18, 0.32), vec3(0.42, 0.33, 0.24), smoothstep(0.4, 0.75, cl));
        float lane = exp(-pow((v - 0.015 + (cl - 0.5) * 0.06) * 26.0, 2.0));
        bg += mwc * band * (0.35 + 0.65 * cl) * (1.0 - 0.75 * lane) * 0.55 * u_nebI;
        /* estrellitas: cada celda tiene una, de tamaño fijo en pantalla */
        float cells = 150.0;
        vec2 cp = mw * cells;
        vec2 cid = floor(cp);
        vec2 sp = vec2(hash(cid), hash(cid + 7.3));
        float dpx = length(fract(cp) - sp) * (u_res.y / cells) / zm;
        float hv = hash(cid + 3.1);
        float on = step(hv, 0.06 + 0.55 * band);
        float mag = pow(hash(cid + 11.7), 3.0);
        bg += vec3(0.9, 0.92, 1.0) * on * exp(-dpx * dpx * 0.9) * (0.15 + 0.6 * mag) * u_nebI;
      }

      /* nebulosas de colores: dos capas a distinta distancia (paralaje) */
      if (u_nebI > 0.001) {
        vec2 n1 = np * exp(-u_travel * 0.026) * 1.4 + vec2(3.1, 7.4);
        vec2 w = vec2(fbm3(n1 * 1.6 + 4.0), fbm3(n1 * 1.6 + 9.0));
        float d1 = fbm5(n1 * 1.3 + w * 0.7);
        float h1 = fbm3(n1 * 0.55 + 2.0);
        float h2 = fbm3(n1 * 0.8 + 13.0);
        vec3 magenta = vec3(0.55, 0.1, 0.45);
        vec3 violet = vec3(0.28, 0.1, 0.55);
        vec3 blue = vec3(0.07, 0.2, 0.62);
        vec3 teal = vec3(0.05, 0.42, 0.5);
        vec3 nc = mix(blue, violet, smoothstep(0.38, 0.6, h1));
        nc = mix(nc, magenta, smoothstep(0.55, 0.72, h1));
        nc = mix(nc, teal, smoothstep(0.58, 0.75, h2) * 0.8);
        float dens = smoothstep(0.42, 0.8, d1);
        float core = smoothstep(0.66, 0.9, d1);
        nc = mix(nc, vec3(1.0, 0.66, 0.3), core * 0.65);
        float dust = smoothstep(0.5, 0.72, fbm3(n1 * 2.6 + 5.0));
        vec3 neb = nc * (dens * 0.75 + core * 0.9) * (1.0 - 0.8 * dust);
        /* capa lejana, más suave */
        vec2 n2 = np * exp(-u_travel * 0.012) * 0.9 + vec2(11.0, 2.0);
        float d2 = fbm3(n2 + w * 0.3);
        neb += mix(vec3(0.05, 0.08, 0.25), vec3(0.22, 0.06, 0.25), fbm3(n2 * 0.7 + 4.0)) * smoothstep(0.45, 0.85, d2) * 0.7;
        bg += neb * u_nebI * 0.75;
      }

      /* galaxias espirales: pasan a los lados durante el viaje */
      for (int i = 0; i < 3; i++) {
        vec4 G = u_gals[i];
        if (G.z < 1.0) continue;
        float fi = float(i);
        vec2 g = (fc - G.xy) / G.z;
        float ca = cos(0.5 + fi * 1.3), sa = sin(0.5 + fi * 1.3);
        g = mat2(ca, -sa, sa, ca) * g;
        g.y /= 0.38 + fi * 0.16;
        float gr = length(g);
        if (gr < 1.6) {
          float ga = atan(g.y, g.x);
          float arm = 0.5 + 0.5 * cos(2.0 * (ga - log(gr + 0.04) * (2.4 + fi * 0.5) - u_time * 0.04));
          float grain = 0.55 + 0.45 * vnoise(g * 14.0 + 3.0 + fi);
          float gal = exp(-gr * 2.6) * (0.25 + 0.75 * pow(arm, 3.0)) * grain * smoothstep(1.5, 0.3, gr);
          vec3 outer = fi < 0.5 ? vec3(0.55, 0.65, 1.0) : (fi < 1.5 ? vec3(0.85, 0.55, 0.95) : vec3(0.5, 0.85, 0.95));
          vec3 gcol = mix(vec3(1.0, 0.85, 0.6), outer, smoothstep(0.05, 0.6, gr));
          bg += gcol * (gal * 0.9 + exp(-gr * gr * 70.0) * 1.2) * G.w;
        }
      }

      /* destello de los fuegos en el cielo */
      if (u_skyP.z > 0.001) {
        vec2 fp = (v_uv * 2.0 - 1.0 - u_skyP.xy) * vec2(u_res.x / u_res.y, 1.0);
        bg += u_skyC * (0.02 + 0.09 * exp(-dot(fp, fp) * 2.5) * u_skyP.z);
      }

      vec4 sc = texture2D(u_scene, v_uv);
      vec3 col = bg * (1.0 - clamp(sc.a, 0.0, 1.0)) + sc.rgb;
      col += (texture2D(u_b1, v_uv).rgb * 0.9 + texture2D(u_b2, v_uv).rgb * 1.15) * u_bloom;

      /* estrella de 5 puntas facetada, con halo y destellos finos */
      if (u_starI > 0.001) {
        vec2 p = (fc - u_star) / u_starSize;           /* en radios de estrella */
        float r = length(p);
        float boost = 1.0 + u_flash * 2.0;
        float tw = 0.85 + 0.15 * sin(u_time * 2.3) * sin(u_time * 1.3 + 1.0);

        /* forma: distancia al borde de una estrella de 5 puntas */
        float ang = atan(p.x, p.y);
        float sector = 1.2566371;
        float a = mod(ang + sector * 0.5, sector) - sector * 0.5;
        vec2 q = r * vec2(abs(sin(a)), cos(a));
        vec2 P1 = vec2(0.0, 1.0);
        vec2 P2 = 0.44 * vec2(sin(sector * 0.5), cos(sector * 0.5));
        vec2 e = P2 - P1;
        float dist = dot(q - P1, normalize(vec2(-e.y, e.x)));
        /* estrella de luz: las puntas se insinúan dentro del brillo, sin contorno duro */
        float inside = 1.0 - smoothstep(-0.35, 0.25, dist);
        float glowShape = exp(-max(dist, 0.0) * 3.2);
        float coreL = exp(-r * r * 5.0);

        /* halo cálido */
        float halo = exp(-r * 0.9) * 0.16 + exp(-r * r * 0.35) * 0.22 + exp(-r * 0.22) * 0.05;

        /* destellos: rayos finos que se afilan, más cortos en diagonal */
        float rr = u_time * 0.05;
        vec2 d1 = mat2(cos(rr), -sin(rr), sin(rr), cos(rr)) * p;
        vec2 d2 = mat2(0.7071, -0.7071, 0.7071, 0.7071) * d1;
        float len = 0.42 - u_flash * 0.25;
        float ray = 0.0;
        ray += exp(-abs(d1.y) / (0.045 + 0.016 * abs(d1.x))) * exp(-abs(d1.x) * len);
        ray += exp(-abs(d1.x) / (0.03 + 0.012 * abs(d1.y))) * exp(-abs(d1.y) * len * 1.3);
        ray += 0.55 * exp(-abs(d2.y) / (0.025 + 0.01 * abs(d2.x))) * exp(-abs(d2.x) * len * 2.2);
        ray += 0.55 * exp(-abs(d2.x) / (0.025 + 0.01 * abs(d2.y))) * exp(-abs(d2.y) * len * 2.2);
        ray *= smoothstep(0.3, 1.2, r) * 0.45 * tw;
        /* reflejo horizontal suave (muy tenue) */
        float streak = exp(-abs(p.y) * 3.5) * exp(-abs(p.x) * 0.09) * 0.05;
        /* anillo que se expande al encenderse */
        float ringR = 1.2 + (1.0 - u_flash) * 5.0;
        float ring = exp(-pow((r - ringR) / 0.8, 2.0)) * u_flash * u_flash * 0.08;

        vec3 glowC = vec3(1.0, 0.82, 0.52);
        vec3 starL = vec3(1.0, 0.86, 0.6) * (inside * 0.45 + glowShape * 0.22)
                   + vec3(1.0, 0.97, 0.9) * coreL * 1.5;
        vec3 light = glowC * (halo + ray + streak + ring) + starL * tw;
        col += light * boost * u_starI;
      }

      /* revelado tipo película */
      col = vec3(1.0) - exp(-col * 1.4);
      vec2 vu = (v_uv - 0.5) * vec2(u_res.x / u_res.y, 1.0);
      col *= mix(0.55, 1.0, smoothstep(1.1, 0.2, length(vu)));
      col += (hash(fc + fract(u_time) * 91.0) - 0.5) / 160.0;
      gl_FragColor = vec4(col, 1.0);
    }`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(vs, fs, attribs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    attribs.forEach((name, i) => gl.bindAttribLocation(p, i, name));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      u[info.name] = gl.getUniformLocation(p, info.name);
    }
    return { p, u };
  }

  let P;
  try {
    P = {
      points: program(POINTS_VS, POINTS_FS, ['a_pos', 'a_col', 'a_size', 'a_seed', 'a_kind', 'a_param']),
      lines: program(POINTS_VS, LINES_FS, ['a_pos', 'a_col', 'a_size', 'a_seed', 'a_kind', 'a_param']),
      orn: program(ORN_VS, ORN_FS, ['a_pos', 'a_col', 'a_size', 'a_seed']),
      bright: program(QUAD_VS, BRIGHT_FS, ['a_pos']),
      blur: program(QUAD_VS, BLUR_FS, ['a_pos']),
      comp: program(QUAD_VS, COMPOSITE_FS, ['a_pos']),
    };
  } catch (err) {
    console.warn('WebGL no disponible, uso la versión 2D:', err);
    fallback();
    return;
  }

  function set(prog, name, a, b) {
    const l = prog.u[name];
    if (!l) return;
    if (b === undefined) gl.uniform1f(l, a); else gl.uniform2f(l, a, b);
  }
  function attribs(n) {
    for (let i = 0; i < 6; i++) i < n ? gl.enableVertexAttribArray(i) : gl.disableVertexAttribArray(i);
  }

  /* ------------------------------------------------------------------ */
  /* Geometría del árbol                                                 */
  /* ------------------------------------------------------------------ */
  const TAU = Math.PI * 2;
  const R = 0.46;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rmax = (y) => (y < 0 || y > 1 ? 0 : R * Math.pow(1 - y, 1.02));

  function mulberry32(a) {
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildGeometry(hi) {
    let rng;
    const rand = (a, b) => a + rng() * (b - a);
    const jit = (a) => (rng() * 2 - 1) * a;

    const pts = [];     // partículas (escarcha, luces, espirales, nieve...)
    const lines = [];   // trazos finos (ramas, ramitas y agujas)
    const push = (x, y, z, r, g, b, size, kind, param) =>
      pts.push(x, y, z, r, g, b, size, Math.random(), kind, param);

    // color: de bronce profundo (interior) a blanco cálido (puntas); "cool" da un toque champán plateado
    function ice(t, cool) {
      const i = 0.13 + 1.0 * Math.pow(t, 1.25);
      return [
        (0.44 + 0.56 * t - cool * 0.04) * i,
        (0.28 + 0.64 * t + cool * 0.02) * i,
        (0.11 + 0.68 * t + cool * 0.12) * i,
      ];
    }
    function vert(x, y, z, t, cool) {
      const c = ice(t, cool);
      lines.push(x, y, z, c[0], c[1], c[2], 0.004, Math.random(), 0, 0);
    }
    function seg(x1, y1, z1, t1, x2, y2, z2, t2, cool) {
      vert(x1, y1, z1, t1, cool);
      vert(x2, y2, z2, t2, cool);
    }
    function frost(x, y, z, t, size, sparkle) {
      const c = ice(t, 0);
      push(x, y, z, c[0] * 1.12, c[1] * 1.08, c[2] * 1.02, size, 0, sparkle ? 1 : 0);
    }

    const needleStep = hi ? 0.0068 : 0.011;
    const branchTips = [], twigTips = [];

    function branch(y0, a, len) {
      const droop = 0.06 + 0.16 * (len / R);
      const at = (s) => {
        const r = 0.012 + len * s;
        const ang = a + 0.1 * s * s;
        return [Math.cos(ang) * r, y0 + 0.05 * s - droop * s * s, Math.sin(ang) * r, ang];
      };

      // eje de la rama
      let prev = at(0);
      for (let i = 1; i <= 8; i++) {
        const s = i / 8;
        const p = at(s);
        seg(prev[0], prev[1], prev[2], 0.04 + 0.3 * (s - 0.125), p[0], p[1], p[2], 0.04 + 0.3 * s, 0);
        prev = p;
      }

      // ramitas a los dos lados, con agujas en espiga
      for (let s = 0.08; s < 0.97; s += 0.045) {
        const p = at(s);
        const ux = Math.cos(p[3]), uz = Math.sin(p[3]);
        for (let side = -1; side <= 1; side += 2) {
          const tl = (0.028 + 0.06 * (len / R)) * (1 - 0.6 * s) * rand(0.75, 1.2);
          let dx = ux * 0.62 - uz * side * 0.78;
          let dz = uz * 0.62 + ux * side * 0.78;
          const dy = rand(-0.26, 0.18);
          const cool = rng() < 0.15 ? 1 : 0;
          const tb = 0.06 + 0.4 * s * s;            // base de la ramita: oscura
          const te = clamp(0.32 + 0.68 * s + jit(0.08), 0, 1); // punta: escarcha
          const end = [p[0] + dx * tl, p[1] + dy * tl - 0.2 * tl, p[2] + dz * tl];
          seg(p[0], p[1], p[2], tb, end[0], end[1], end[2], te, cool);

          // agujas: pares inclinados hacia adelante y un poco hacia abajo
          const px = -dz, pz = dx; // perpendicular horizontal
          const nn = Math.max(1, Math.floor(tl / needleStep));
          for (let n = 1; n <= nn; n++) {
            const u = n / (nn + 1);
            const bx = p[0] + dx * tl * u, by = p[1] + (dy - 0.2 * u) * tl * u, bz = p[2] + dz * tl * u;
            const tm = tb + (te - tb) * u;
            const nl = (0.0075 + 0.003 * rng()) * (1 - u * 0.35);
            for (let k = -1; k <= 1; k += 2) {
              const nx = dx * 0.55 + px * k * 0.75, nz = dz * 0.55 + pz * k * 0.75, ny = -0.3 + jit(0.45);
              seg(bx, by, bz, tm * 0.85, bx + nx * nl, by + ny * nl, bz + nz * nl, Math.min(1, tm * 1.12), cool);
              if (rng() < 0.17) frost(bx + nx * nl, by + ny * nl, bz + nz * nl, Math.min(1, tm * 1.15), 0.0024, rng() < 0.6);
            }
          }

          // escarcha en la punta de la ramita
          if (rng() < 0.9) frost(end[0] + jit(0.003), end[1] + 0.002, end[2] + jit(0.003), te, 0.0036, true);
          if (rng() < 0.25) twigTips.push(end);
        }
      }

      // mechón escarchado en la punta de la rama
      const tip = at(1);
      for (let i = 0; i < 14; i++) {
        frost(tip[0] + jit(0.013), tip[1] + jit(0.009), tip[2] + jit(0.013), rand(0.75, 1), 0.0032, i < 4);
      }
      branchTips.push([tip[0], tip[1], tip[2], len]);
    }

    rng = mulberry32(20261224);
    // pisos de ramas: cada piso tiene 3 coronas, la de abajo es la más larga (efecto de "repisa")
    const tiers = 12, subs = 3, span = 0.87;
    for (let ti = 0; ti < tiers; ti++) {
      const yBase = 0.03 + (ti / tiers) * span;
      for (let si = 0; si < subs; si++) {
        const y0 = yBase + (si / subs) * (span / tiers);
        const L = rmax(yBase) * (1 - 0.22 * (si / subs));
        const nB = Math.max(4, Math.round((hi ? 5 : 4) + (hi ? 10 : 8) * (1 - y0)));
        const off = rng() * TAU;
        for (let b = 0; b < nB; b++) {
          branch(y0 + jit(0.006), off + (b / nB) * TAU + jit(0.22), L * rand(0.88, 1.06));
        }
      }
    }
    // punta del árbol
    seg(0, 0.86, 0, 0.5, 0, 1.03, 0, 1, 0);
    for (let y = 0.9; y < 1.0; y += 0.022) {
      const off = rng() * TAU;
      for (let b = 0; b < 4; b++) branch(y, off + (b / 4) * TAU, rmax(y) + 0.02);
    }

    // polvo de escarcha dentro del volumen (da cuerpo sin tapar la estructura)
    const dust = hi ? 9000 : 5000;
    for (let i = 0; i < dust; i++) {
      const y = 1 - Math.sqrt(rng());
      const a = rng() * TAU;
      const r = rmax(y) * Math.pow(rng(), 0.5) * 0.95;
      frost(Math.cos(a) * r, y - 0.03 * rng(), Math.sin(a) * r, 0.15 + 0.4 * rng(), 0.0026);
    }

    // lucecitas parpadeantes
    const nLights = hi ? 700 : 460;
    for (let i = 0; i < nLights; i++) {
      const src = Math.random() < 0.6 ? twigTips : branchTips;
      const p = src[(Math.random() * src.length) | 0];
      const warm = Math.random() < 0.6;
      push(p[0] * 1.02, p[1] + 0.004, p[2] * 1.02,
        warm ? 1.35 : 1.2, warm ? 0.92 : 1.1, warm ? 0.45 : 0.9,
        0.0065 + Math.random() * 0.004, 1, 0);
    }

    // espirales de luz
    for (let k = 0; k < 2; k++) {
      const N = hi ? 2600 : 1600;
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1);
        const y = -0.05 + t * 1.08;
        const ang = t * 3.4 * TAU + k * Math.PI;
        const rr = rmax(clamp(y, 0, 1)) * 1.17 + 0.05 + 0.07 * (1 - t);
        const th = 0.0055;
        push(Math.cos(ang) * rr + (Math.random() * 2 - 1) * th, y + (Math.random() * 2 - 1) * th * 0.5,
          Math.sin(ang) * rr + (Math.random() * 2 - 1) * th, 1.0, 0.74, 0.36, 0.003, 2, t);
      }
      const B = 120;
      for (let i = 0; i < B; i++) {
        const t = (i + 0.5) / B;
        const y = -0.05 + t * 1.08;
        const ang = t * 3.4 * TAU + k * Math.PI;
        const rr = rmax(clamp(y, 0, 1)) * 1.17 + 0.05 + 0.07 * (1 - t);
        push(Math.cos(ang) * rr, y, Math.sin(ang) * rr, 1.25, 1.02, 0.7, 0.0075, 2, t);
      }
    }

    // nieve
    const nSnow = hi ? 520 : 300;
    for (let i = 0; i < nSnow; i++) {
      push((Math.random() * 2 - 1) * 1.7, Math.random() * 2.6 - 0.6, (Math.random() * 2 - 1) * 1.5 - 0.2,
        0.8, 0.76, 0.68, 0.003 + Math.random() * 0.006, 3, 0.03 + Math.random() * 0.06);
    }

    // fuegos artificiales: por grupo, un cohete (12 puntos) y chispas con rastro.
    // Las chispas van de 4 en 4 con la misma dirección principal (para el tipo "crossette")
    const nSpark = hi ? 168 : 112, trail = hi ? 7 : 6;
    for (let slot = 0; slot < FW_N; slot++) {
      for (let j = 0; j < 12; j++) push(j / 11, 0, 0, 1, 1, 1, 0, 5, slot * 8 + 7);
      for (let i = 0; i < nSpark; i += 4) {
        const z = Math.random() * 2 - 1, a = Math.random() * TAU, r = Math.sqrt(1 - z * z);
        const d = [Math.cos(a) * r, Math.sin(a) * r, z];
        const ca = Math.random() * TAU;
        for (let c = 0; c < 4; c++) {
          const cang = ca + c * Math.PI / 2;
          const inner = Math.random() < 0.4 ? 1 : 0;
          for (let l = 0; l < trail; l++) {
            push(d[0], d[1], d[2], Math.cos(cang), Math.sin(cang), 0, inner, 5, slot * 8 + l);
          }
        }
      }
    }

    // esferas colgando de las puntas de las ramas
    const palette = [
      [0.95, 0.68, 0.26], // dorado
      [0.92, 0.8, 0.6],   // champán
      [0.78, 0.48, 0.2],  // oro viejo
      [1.0, 0.84, 0.48],  // oro claro
      [0.92, 0.8, 0.6],
      [0.95, 0.68, 0.26],
    ];
    const orn = [];
    const placed = [];
    const want = hi ? 46 : 34;
    // reparto por altura: cada franja recibe esferas según su ancho (abajo más, arriba menos)
    const bands = 8;
    const byBand = Array.from({ length: bands }, () => []);
    branchTips.filter((t) => t[1] < 0.86).forEach((t) => {
      byBand[clamp(Math.floor((t[1] / 0.86) * bands), 0, bands - 1)].push(t);
    });
    byBand.forEach((b) => b.sort(() => Math.random() - 0.5));
    const weights = byBand.map((_, i) => 1 - (i + 0.5) / bands * 0.75);
    const wsum = weights.reduce((x, y) => x + y, 0);
    const tips = [];
    byBand.forEach((b, i) => tips.push(...b.slice(0, Math.round((want * weights[i]) / wsum) + 3)));
    for (const t of tips) {
      if (placed.length >= want) break;
      const size = (0.015 + Math.pow(Math.random(), 2) * 0.017) * (1 - t[1] * 0.3);
      const p = [t[0] * 0.98, t[1] - 0.012 - size, t[2] * 0.98];
      if (placed.some((o) => Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < o[3] + size + 0.03)) continue;
      placed.push([p[0], p[1], p[2], size]);
      const c = palette[placed.length % palette.length];
      orn.push(p[0], p[1], p[2], c[0], c[1], c[2], size, Math.random());
    }

    // universo: estrellas repartidas en un túnel profundo frente a la cámara
    const nStars = hi ? 6500 : 4200, nStreak = hi ? 1500 : 1000;
    for (let i = 0; i < nStars; i++) {
      const a = Math.random() * TAU, r = 0.15 + Math.sqrt(Math.random()) * 12;
      const temp = Math.random();
      const c = temp < 0.35 ? [0.75, 0.84, 1.0] : temp < 0.8 ? [1.0, 0.97, 0.92] : [1.0, 0.82, 0.58];
      const b = 0.55 + Math.pow(Math.random(), 4) * 2.2;
      const x = Math.cos(a) * r, y = Math.sin(a) * r, z = Math.random() * 20;
      push(x, y, z, c[0], c[1], c[2], b, 6, 0);
      if (i < nStreak) {
        lines.push(x, y, z, c[0], c[1], c[2], b, Math.random(), 6, 0);
        lines.push(x, y, z, c[0] * 0.3, c[1] * 0.3, c[2] * 0.3, b, Math.random(), 6, 1);
      }
    }

    return { points: new Float32Array(pts), lines: new Float32Array(lines), ornaments: new Float32Array(orn) };
  }

  /* ------------------------------------------------------------------ */
  /* Buffers y render targets                                            */
  /* ------------------------------------------------------------------ */
  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const ptBuf = gl.createBuffer();
  const ornBuf = gl.createBuffer();
  const lineBuf = gl.createBuffer();
  let nPoints = 0, nLines = 0, nOrn = 0, builtHi = null;

  function upload(hi) {
    const t0 = performance.now();
    const g = buildGeometry(hi);
    window.__arbol = { modo: hi ? 'PC' : 'celular', ms: Math.round(performance.now() - t0) };
    gl.bindBuffer(gl.ARRAY_BUFFER, ptBuf);
    gl.bufferData(gl.ARRAY_BUFFER, g.points, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf);
    gl.bufferData(gl.ARRAY_BUFFER, g.lines, gl.STATIC_DRAW);
    nLines = g.lines.length / 10;
    gl.bindBuffer(gl.ARRAY_BUFFER, ornBuf);
    gl.bufferData(gl.ARRAY_BUFFER, g.ornaments, gl.STATIC_DRAW);
    nPoints = g.points.length / 10;
    nOrn = g.ornaments.length / 8;
    Object.assign(window.__arbol, { particulas: nPoints, lineas: nLines / 2, esferas: nOrn, texturaHDR: texType !== gl.UNSIGNED_BYTE });
    builtHi = hi;
  }

  const maxPt = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1] || 64;

  function makeTarget(w, h, depth, type) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, type, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    let rb = null;
    if (depth) {
      rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    }
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fb, rb, w, h, ok };
  }
  function freeTarget(t) {
    if (!t) return;
    gl.deleteTexture(t.tex);
    gl.deleteFramebuffer(t.fb);
    if (t.rb) gl.deleteRenderbuffer(t.rb);
  }

  // Texturas de media precisión (HDR) si el equipo lo permite: el brillo se ve más suave
  let texType = gl.UNSIGNED_BYTE;
  (() => {
    const hf = gl.getExtension('OES_texture_half_float');
    const hfl = gl.getExtension('OES_texture_half_float_linear');
    gl.getExtension('EXT_color_buffer_half_float');
    if (hf && hfl) {
      const t = makeTarget(4, 4, false, hf.HALF_FLOAT_OES);
      if (t.ok) texType = hf.HALF_FLOAT_OES;
      freeTarget(t);
    }
  })();

  let scene, b1, b1t, b2, b2t;

  /* ------------------------------------------------------------------ */
  /* Tamaño y cámara                                                     */
  /* ------------------------------------------------------------------ */
  const D_END = 2.8;
  let W = 0, H = 0, dpr = 1, f = 1, cx = 0, cy = 0, lowQ = false;

  function resize() {
    const r = canvas.getBoundingClientRect();
    const nw = Math.max(1, r.width), nh = Math.max(1, r.height);
    // celular: hasta 2x de nitidez; PC: 1.5x. Si el equipo va lento, se baja.
    const cap = nw < 700 ? (lowQ ? 1.25 : 2) : (lowQ ? 1 : 1.5);
    const ndpr = Math.min(window.devicePixelRatio || 1, cap);
    if (nw === W && nh === H && ndpr === dpr && scene) return;
    W = nw; H = nh; dpr = ndpr;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    const hi = W >= 700;
    if (builtHi !== hi) upload(hi);

    const s = Math.min((H * 0.53) / 1.12, (W * 0.98) / 1.2);
    f = s * D_END;
    cx = W / 2;
    cy = H * 0.385;

    [scene, b1, b1t, b2, b2t].forEach(freeTarget);
    const w = canvas.width, h = canvas.height;
    scene = makeTarget(w, h, true, texType);
    b1 = makeTarget(Math.max(1, w >> 2), Math.max(1, h >> 2), false, texType);
    b1t = makeTarget(b1.w, b1.h, false, texType);
    b2 = makeTarget(Math.max(1, w >> 3), Math.max(1, h >> 3), false, texType);
    b2t = makeTarget(b2.w, b2.h, false, texType);
  }

  /* ------------------------------------------------------------------ */
  /* Render                                                              */
  /* ------------------------------------------------------------------ */
  const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeInOut = (t) => {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };

  function quad(prog, target) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(0, 0, target ? target.w : canvas.width, target ? target.h : canvas.height);
    gl.useProgram(prog.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    attribs(1);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }
  function bindTex(prog, name, unit, target) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, target.tex);
    if (prog.u[name]) gl.uniform1i(prog.u[name], unit);
  }
  function blur(src, tmp, spread) {
    quad(P.blur, tmp);
    bindTex(P.blur, 'u_tex', 0, src);
    set(P.blur, 'u_dir', spread / src.w, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    quad(P.blur, src);
    bindTex(P.blur, 'u_tex', 0, tmp);
    set(P.blur, 'u_dir', 0, spread / src.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* Programador de fuegos artificiales: decide dónde, cuándo y de qué tipo es cada uno */
  const FW_COLORS = [
    [1.0, 0.72, 0.3],   // dorado
    [1.0, 0.9, 0.72],   // champán
    [1.0, 0.55, 0.5],   // oro rosa
    [0.85, 0.9, 1.0],   // plata
    [0.78, 0.55, 1.0],  // violeta
    [0.45, 0.9, 0.95],  // turquesa
    [1.0, 0.42, 0.32],  // rojo cálido
  ];
  const FW_LIFE = [2.4, 2.4, 3.9, 2.9, 2.7, 3.1, 2.4, 2.9];
  const fwA = new Float32Array(FW_N * 4).fill(-1);
  const fwB = new Float32Array(FW_N * 4);
  const fwC = new Float32Array(FW_N * 4);
  const fwEnd = new Array(FW_N).fill(-1);
  let fwNext = 11, fwFinale = 24;
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  function launchFw(i, t0) {
    const type = (Math.random() * 8) | 0;
    let c1 = pick(FW_COLORS), c2 = pick(FW_COLORS);
    if (type === 2 || type === 5) { c1 = FW_COLORS[0]; c2 = FW_COLORS[1]; }
    if (type === 7) { c1 = c2 = FW_COLORS[3]; }
    while (c2 === c1 && type !== 7 && type !== 2 && type !== 5) c2 = pick(FW_COLORS);
    // a los lados del árbol, o arriba de la estrella de vez en cuando
    let x, y;
    if (Math.random() < 0.2) { x = (Math.random() * 2 - 1) * 0.35; y = 0.72 + Math.random() * 0.2; }
    else { x = (Math.random() < 0.5 ? -1 : 1) * (0.32 + Math.random() * 0.6); y = 0.05 + Math.random() * 0.8; }
    const L = 0.8 + Math.random() * 0.45;
    const R = (W < H ? 0.12 : 0.13) + Math.random() * 0.1;
    fwA.set([x, y, t0, type], i * 4);
    fwB.set([c1[0], c1[1], c1[2], R], i * 4);
    fwC.set([c2[0], c2[1], c2[2], L], i * 4);
    fwEnd[i] = t0 + L + FW_LIFE[type] + 0.5;
  }
  function updateFireworks(t) {
    if (reduce) return;
    for (let i = 0; i < FW_N; i++) {
      if (t < fwEnd[i] || t < fwNext) continue;
      launchFw(i, fwNext);
      fwNext += 0.35 + Math.random() * 0.9;
    }
    // gran final cada cierto tiempo: varios a la vez
    if (t > fwFinale) {
      let n = 0;
      for (let i = 0; i < FW_N && n < 5; i++) {
        if (t >= fwEnd[i]) { launchFw(i, t + n * 0.12); n++; }
      }
      fwFinale = t + 16 + Math.random() * 8;
    }
  }
  // luz que deja cada explosión en el cielo
  function skyFlash(t) {
    let best = 0, bx = 0, by = 0, r = 0, g = 0, b = 0;
    for (let i = 0; i < FW_N; i++) {
      const t0 = fwA[i * 4 + 2];
      if (t0 < 0) continue;
      const tau = t - t0 - fwC[i * 4 + 3];
      if (tau < 0 || tau > 2) continue;
      const w = Math.exp(-tau * 3.2);
      r += fwB[i * 4] * w; g += fwB[i * 4 + 1] * w; b += fwB[i * 4 + 2] * w;
      if (w > best) { best = w; bx = fwA[i * 4]; by = fwA[i * 4 + 1]; }
    }
    return { r, g, b, best, bx, by };
  }

  let start = performance.now();
  const timeOffset = reduce ? 12 : 0;
  let running = true, raf = 0;
  let perfFrames = 0, perfTime = 0, last = start;

  function setCamera(prog, cam) {
    set(prog, 'u_res', W, H);
    set(prog, 'u_center', cx, cy);
    set(prog, 'u_f', f);
    set(prog, 'u_D', cam.D);
    set(prog, 'u_ly', cam.ly);
    set(prog, 'u_rot', cam.rot);
    set(prog, 'u_time', cam.t);
    set(prog, 'u_dpr', dpr);
    set(prog, 'u_maxPt', maxPt);
    set(prog, 'u_fade', cam.fade);
    set(prog, 'u_build', cam.build);
    set(prog, 'u_lines', 0);
    set(prog, 'u_travel', cam.travel);
    set(prog, 'u_speed', cam.speed);
    set(prog, 'u_vp', cx, cam.starY);
    set(prog, 'u_spaceF', Math.max(W, H) * 0.9);
    set(prog, 'u_spaceI', cam.spaceI);
  }

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    resize();

    const t = (now - start) / 1000 + timeOffset;
    // 0–4.6 s viaje por el universo · 4.6 s llega a la estrella · 4.8–8.2 s el polvo forma el árbol
    const TRAVEL = 4.6, DIST = 38;
    const travel = DIST * easeInOut(t / TRAVEL);
    const speed = t < TRAVEL ? (DIST * (easeInOut((t + 0.02) / TRAVEL) - easeInOut((t - 0.02) / TRAVEL))) / 0.04 : 0;
    const build = clamp((t - 4.8) / 3.6, 0, 1) * 1.55;
    const intro = ease(build / 1.55);
    const D = D_END * (1 + 0.12 * (1 - intro));
    const cam = {
      t, travel, speed, build,
      D,
      ly: 0.5,
      rot: t * (reduce ? 0.06 : 0.2) + 0.5,
      fade: intro,
      spaceI: 1 - 0.45 * intro,
      starY: cy - (1.085 - 0.5) * (f / D),
    };

    // 1) escena
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fb);
    gl.viewport(0, 0, scene.w, scene.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    // esferas (sólidas, escriben profundidad)
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(true);
    gl.useProgram(P.orn.p);
    setCamera(P.orn, cam);
    gl.bindBuffer(gl.ARRAY_BUFFER, ornBuf);
    attribs(4);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 32, 24);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 32, 28);
    gl.drawArrays(gl.POINTS, 0, nOrn);

    // partículas de luz (suma de luz, no escriben profundidad)
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    gl.depthMask(false);
    gl.useProgram(P.points.p);
    setCamera(P.points, cam);
    set(P.points, 'u_reveal', ease((t - 8.0) / 3.4));
    set(P.points, 'u_focus', cam.D);
    set(P.points, 'u_burstStart', 11);
    set(P.points, 'u_fwI', clamp((t - 11) / 2, 0, 1));
    updateFireworks(t);
    if (P.points.u['u_fwA[0]']) {
      gl.uniform4fv(P.points.u['u_fwA[0]'], fwA);
      gl.uniform4fv(P.points.u['u_fwB[0]'], fwB);
      gl.uniform4fv(P.points.u['u_fwC[0]'], fwC);
    }
    set(P.points, 'u_kRef', 2100);
    const layout = (buf) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      attribs(6);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 40, 24);
      gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 40, 28);
      gl.vertexAttribPointer(4, 1, gl.FLOAT, false, 40, 32);
      gl.vertexAttribPointer(5, 1, gl.FLOAT, false, 40, 36);
    };
    layout(ptBuf);
    gl.drawArrays(gl.POINTS, 0, nPoints);

    // ramas y agujas como trazos finos
    gl.useProgram(P.lines.p);
    setCamera(P.lines, cam);
    set(P.lines, 'u_lines', 1);
    set(P.lines, 'u_reveal', 1);
    set(P.lines, 'u_focus', cam.D);
    set(P.lines, 'u_burstStart', 11);
    set(P.lines, 'u_fwI', 0);
    set(P.lines, 'u_kRef', 2100);
    layout(lineBuf);
    gl.drawArrays(gl.LINES, 0, nLines);

    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    // 2) resplandor
    quad(P.bright, b1);
    bindTex(P.bright, 'u_tex', 0, scene);
    set(P.bright, 'u_texel', 1.5 / scene.w, 1.5 / scene.h);
    set(P.bright, 'u_knee', 0.04);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    blur(b1, b1t, 1);
    blur(b1, b1t, 2);

    quad(P.bright, b2);
    bindTex(P.bright, 'u_tex', 0, b1);
    set(P.bright, 'u_texel', 1 / b1.w, 1 / b1.h);
    set(P.bright, 'u_knee', 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    blur(b2, b2t, 1.5);
    blur(b2, b2t, 3);

    // 3) composición final con estrella
    const k = f / cam.D;
    const starY = cam.starY;
    const approach = ease(t / TRAVEL);
    const appear = 0.35 + 0.65 * approach;
    const flash = t > TRAVEL ? Math.exp(-(t - TRAVEL) * 1.6) : 0;
    // galaxia: un objeto lejano que crece y se va de lado mientras avanzamos
    const galF = Math.max(W, H) * 0.9 * dpr;

    quad(P.comp, null);
    bindTex(P.comp, 'u_scene', 0, scene);
    bindTex(P.comp, 'u_b1', 1, b1);
    bindTex(P.comp, 'u_b2', 2, b2);
    set(P.comp, 'u_res', canvas.width, canvas.height);
    set(P.comp, 'u_star', cx * dpr, (H - starY) * dpr);
    set(P.comp, 'u_glowC', cx * dpr, (H - cy) * dpr);
    set(P.comp, 'u_starI', appear * (0.9 + 0.1 * Math.sin(t * 2.6)));
    set(P.comp, 'u_flash', flash);
    set(P.comp, 'u_starRot', t * 0.08);
    set(P.comp, 'u_starSize', k * 0.055 * dpr * (0.3 + 0.7 * approach));
    set(P.comp, 'u_travel', travel);
    set(P.comp, 'u_nebI', 1 - 0.6 * intro);
    // [x, y, profundidad, tamaño] de cada galaxia en el espacio
    const galDefs = [[-3.2, 1.4, 33, 3.2], [4.2, -2.4, 22, 2.6], [-4.6, -0.5, 70, 4.2]];
    const galArr = new Float32Array(12);
    galDefs.forEach((g, i) => {
      const z = g[2] - travel;
      if (z < 0.6) return;
      galArr[i * 4] = cx * dpr + (g[0] / z) * galF;
      galArr[i * 4 + 1] = (H - starY) * dpr + (g[1] / z) * galF;
      galArr[i * 4 + 2] = (g[3] / z) * galF * 0.5;
      galArr[i * 4 + 3] = (i === 2 ? 0.8 : 1) * (1 - 0.5 * intro);
    });
    if (P.comp.u['u_gals[0]']) gl.uniform4fv(P.comp.u['u_gals[0]'], galArr);
    set(P.comp, 'u_time', t);
    const sf = skyFlash(t);
    if (P.comp.u.u_skyC) {
      gl.uniform3f(P.comp.u.u_skyC, sf.r, sf.g, sf.b);
      gl.uniform3f(P.comp.u.u_skyP, sf.bx, sf.by, sf.best);
    }
    set(P.comp, 'u_bloom', 1.0 + 0.3 * intro);
    set(P.comp, 'u_intro', intro);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // calidad adaptativa: si va lento, baja la resolución una vez
    const dt = now - last;
    last = now;
    if (t > 3 && !lowQ && dt < 250) {
      perfFrames++;
      perfTime += dt;
      if (perfFrames >= 90) {
        if (perfTime / perfFrames > 33) lowQ = true;
        perfFrames = 0; perfTime = 0;
        
      }
    }
  }

  function play() {
    if (raf || gated) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function pause() {
    running = false;
    cancelAnimationFrame(raf);
    raf = 0;
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); pause(); });

  resize();
  if (!gated) raf = requestAnimationFrame(frame);
  document.addEventListener('invitacion:abierta', () => {
    gated = false;
    start = performance.now();
    play();
  }, { once: true });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => (entries[0].isIntersecting ? play() : pause())).observe(canvas);
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : play()));
})();
