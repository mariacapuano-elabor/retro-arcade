/* =====================================================================
   RETRO.JS — il motore della Retro Arcade
   Grafica pixel, font 3x5, sprite da testo, suoni chiptune, musica,
   tasti/gamepad, scene, particelle, record. Nessuna dipendenza.
   ===================================================================== */
(function () {
  'use strict';

  // ------------------------------------------------------------------
  // PALETTE PER EPOCA (stessi 16 nomi in tutte le epoche)
  // ------------------------------------------------------------------
  const PALETTES = {
    '70': {
      name: 'Fosfori 1970',
      colors: {
        black: '#050805', white: '#e8f0e0', red: '#ff4a3d', pink: '#ff7fa8',
        orange: '#ffa62b', yellow: '#ffd84a', lime: '#8dff5a', green: '#33ff66',
        teal: '#1f9e6e', cyan: '#6af7e0', blue: '#4a8cff', navy: '#0f2a20',
        purple: '#b46cff', brown: '#8a5a2b', gray: '#7a8a7a', darkgray: '#24302a',
      },
    },
    '80': {
      name: 'Neon Arcade 1980',
      colors: {
        black: '#0b0221', white: '#fff8f0', red: '#ff3b4e', pink: '#ff4fd8',
        orange: '#ff9e1f', yellow: '#ffe74c', lime: '#a8ff3e', green: '#17d97a',
        teal: '#0fa3a3', cyan: '#2de2ff', blue: '#3a6bff', navy: '#1b1464',
        purple: '#9b4dff', brown: '#a35a2a', gray: '#9a94b8', darkgray: '#3a2f66',
      },
    },
    '90': {
      name: 'Console 16-bit 1990',
      colors: {
        black: '#16171f', white: '#f5f1e8', red: '#d6394b', pink: '#f27ea9',
        orange: '#f2994a', yellow: '#ffd166', lime: '#b8e05a', green: '#3fa34d',
        teal: '#2a9d8f', cyan: '#7fdcf0', blue: '#3e6fd8', navy: '#24305e',
        purple: '#7c4dbd', brown: '#8c5a3c', gray: '#9aa3b5', darkgray: '#454b63',
      },
    },
  };

  const SPRITE_KEYS = {
    k: 'black', w: 'white', r: 'red', p: 'pink', o: 'orange', y: 'yellow',
    l: 'lime', g: 'green', t: 'teal', c: 'cyan', b: 'blue', n: 'navy',
    v: 'purple', m: 'brown', a: 'gray', d: 'darkgray',
  };

  // ------------------------------------------------------------------
  // FONT PIXEL 3x5 (ogni cifra = una riga, bit 4-2-1 = colonne)
  // ------------------------------------------------------------------
  const FONT = {
    A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644',
    G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447',
    M: '57755', N: '65555', O: '25552', P: '65644', Q: '25563', R: '65655',
    S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255',
    Y: '55222', Z: '71247',
    0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616',
    6: '34652', 7: '71222', 8: '25252', 9: '25316',
    ' ': '00000', '.': '00002', ',': '00024', '!': '22202', '?': '61202',
    ':': '02020', ';': '02024', '-': '00700', '+': '02720', '/': '11244',
    "'": '22000', '"': '55000', '(': '12221', ')': '42224', '=': '07070',
    '*': '52725', '<': '12421', '>': '42124', '#': '57575', '%': '51245',
    '_': '00007', '@': '25743', '&': '25357', '$': '37676', '[': '64446',
    ']': '31113', '^': '25000',
    '←': '24742',
    '→': '21712',
    '↑': '27222',                          // ↑
    '↓': '22272',                          // ↓
    '♥': '05720',                          // ♥
    '★': '27252',                          // ★
  };

  function normalizeText(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  }

  // ------------------------------------------------------------------
  // UTILITÀ
  // ------------------------------------------------------------------
  const Retro = {
    PALETTES,
    SPRITE_KEYS,
    rnd: (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)),
    rndi: (a, b) => (b === undefined ? Math.floor(Math.random() * a) : Math.floor(a + Math.random() * (b - a + 1))),
    choose: (arr) => arr[Math.floor(Math.random() * arr.length)],
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    lerp: (a, b, t) => a + (b - a) * t,
    dist: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1),
    overlap: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
  };

  // ------------------------------------------------------------------
  // AUDIO: effetti e musica chiptune con WebAudio
  // ------------------------------------------------------------------
  let ac = null, master = null, noiseBuf = null;
  let muted = localStorage.getItem('retro.muted') === '1';

  function audio() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.3;
      master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  function getNoise(a) {
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }

  Retro.tone = function ({ freq = 440, to = null, dur = 0.1, wave = 'square', vol = 0.5, delay = 0, noise = false, at = null } = {}) {
    const a = audio();
    if (!a) return;
    const t = at !== null ? at : a.currentTime + delay;
    const g = a.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    g.connect(master);
    let src;
    if (noise) {
      src = a.createBufferSource();
      src.buffer = getNoise(a);
      src.playbackRate.value = Math.max(0.1, freq / 440);
    } else {
      src = a.createOscillator();
      src.type = wave;
      src.frequency.setValueAtTime(freq, t);
      if (to) src.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t + dur);
    }
    src.connect(g);
    src.start(t);
    src.stop(t + dur + 0.05);
  };

  const SFX = {
    blip: () => Retro.tone({ freq: 660, dur: 0.06, vol: 0.3 }),
    coin: () => { Retro.tone({ freq: 988, dur: 0.08, vol: 0.35 }); Retro.tone({ freq: 1319, dur: 0.25, vol: 0.35, delay: 0.08 }); },
    jump: () => Retro.tone({ freq: 220, to: 720, dur: 0.16, vol: 0.35 }),
    shoot: () => Retro.tone({ freq: 900, to: 120, dur: 0.12, wave: 'sawtooth', vol: 0.25 }),
    hit: () => { Retro.tone({ noise: true, freq: 300, dur: 0.15, vol: 0.5 }); Retro.tone({ freq: 220, to: 60, dur: 0.15, vol: 0.3 }); },
    explode: () => { Retro.tone({ noise: true, freq: 140, dur: 0.6, vol: 0.7 }); Retro.tone({ freq: 120, to: 30, dur: 0.5, wave: 'triangle', vol: 0.5 }); },
    powerup: () => [523, 659, 784, 1047, 1319].forEach((f, i) => Retro.tone({ freq: f, dur: 0.08, wave: 'triangle', vol: 0.4, delay: i * 0.06 })),
    lose: () => [494, 466, 440, 415].forEach((f, i) => Retro.tone({ freq: f, to: i === 3 ? 200 : null, dur: i === 3 ? 0.6 : 0.2, vol: 0.35, delay: i * 0.22 })),
    start: () => [392, 523, 659, 784].forEach((f, i) => Retro.tone({ freq: f, dur: 0.1, vol: 0.35, delay: i * 0.07 })),
  };
  Retro.sfx = function (name) {
    if (SFX[name]) SFX[name]();
    else console.warn('Retro.sfx: suono sconosciuto "' + name + '". Disponibili: ' + Object.keys(SFX).join(', '));
  };

  // --- musica -------------------------------------------------------
  const NOTE_IDX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function noteFreq(n) {
    const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(n);
    if (!m) return null;
    let semi = NOTE_IDX[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    const midi = (parseInt(m[3], 10) + 1) * 12 + semi;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  function parseNotes(str) {
    return str.trim().split(/\s+/).map((tok) => {
      const [n, len] = tok.split(':');
      return { f: n === '-' || n === '.' ? null : noteFreq(n), len: len ? parseFloat(len) : 1 };
    });
  }
  let musicTimer = null;
  Retro.music = function (tracks, { bpm = 140, wave = 'square', loop = true, vol = 0.18 } = {}) {
    Retro.stopMusic();
    const a = audio();
    if (!a) return;
    if (typeof tracks === 'string') tracks = [{ notes: tracks, wave }];
    const step = 60 / bpm / 2; // ogni nota = un ottavo
    const state = tracks.map((t) => ({ notes: parseNotes(t.notes), wave: t.wave || wave, vol: t.vol || vol, i: 0, next: a.currentTime + 0.05, done: false }));
    musicTimer = setInterval(() => {
      for (const s of state) {
        while (!s.done && s.next < a.currentTime + 0.25) {
          const n = s.notes[s.i];
          const d = n.len * step;
          if (n.f) Retro.tone({ freq: n.f, dur: d * 0.9, wave: s.wave, vol: s.vol, at: s.next });
          s.next += d;
          s.i++;
          if (s.i >= s.notes.length) { if (loop) s.i = 0; else s.done = true; }
        }
      }
      if (state.every((s) => s.done)) Retro.stopMusic();
    }, 50);
  };
  Retro.stopMusic = function () { if (musicTimer) clearInterval(musicTimer); musicTimer = null; };

  Retro.setMuted = function (m) {
    muted = m;
    localStorage.setItem('retro.muted', m ? '1' : '0');
    if (master) master.gain.value = m ? 0 : 0.3;
    document.querySelectorAll('[data-act="mute"]').forEach((b) => (b.textContent = m ? '\u{1F507}' : '\u{1F50A}'));
  };
  Retro.isMuted = () => muted;

  // ------------------------------------------------------------------
  // INPUT: tastiera + gamepad + clic/tocco
  // ------------------------------------------------------------------
  const KEYMAP = {
    left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
    up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
    a: ['Space', 'KeyZ', 'KeyJ'], b: ['KeyX', 'KeyK'], start: ['Enter', 'NumpadEnter'],
  };
  const BUTTONS = Object.keys(KEYMAP);
  const CODE_TO_BTN = {};
  for (const b of BUTTONS) for (const c of KEYMAP[b]) CODE_TO_BTN[c] = b;
  const codesDown = new Set();
  const queued = new Set();
  let pointerDown = false;
  const cur = {}, prev = {}, pressed = {};

  function pollInput() {
    const pad = (navigator.getGamepads ? Array.from(navigator.getGamepads()) : []).find((p) => p);
    for (const b of BUTTONS) {
      let down = KEYMAP[b].some((c) => codesDown.has(c));
      if (pad) {
        const pb = (i) => pad.buttons[i] && pad.buttons[i].pressed;
        const ax = pad.axes || [];
        if (b === 'left') down = down || pb(14) || ax[0] < -0.5;
        if (b === 'right') down = down || pb(15) || ax[0] > 0.5;
        if (b === 'up') down = down || pb(12) || ax[1] < -0.5;
        if (b === 'down') down = down || pb(13) || ax[1] > 0.5;
        if (b === 'a') down = down || pb(0);
        if (b === 'b') down = down || pb(1) || pb(2);
        if (b === 'start') down = down || pb(9);
      }
      if ((b === 'a' || b === 'start') && pointerDown) down = true;
      cur[b] = down;
      pressed[b] = queued.has(b) || (down && !prev[b]);
    }
    queued.clear();
  }
  function endInputFrame() { for (const b of BUTTONS) prev[b] = cur[b]; }

  // ------------------------------------------------------------------
  // CREAZIONE DEL GIOCO
  // ------------------------------------------------------------------
  Retro.create = function (cfg = {}) {
    const era = String(cfg.era || '80');
    const pal = (PALETTES[era] || PALETTES['80']).colors;
    const W = cfg.width || 256, H = cfg.height || 224;
    const title = cfg.title || 'RETRO GAME';
    const id = cfg.id || title.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    // --- pagina: cornice cabinato --------------------------------------
    document.title = title + ' — Retro Arcade';
    document.body.classList.add('retro-body', 'era-' + era);
    const controls = Object.assign({}, cfg.controls || { 'FRECCE': 'MUOVI', 'SPAZIO': 'AZIONE' }, { 'P': 'PAUSA', 'M': 'AUDIO' });
    const shell = document.createElement('div');
    shell.className = 'retro-shell';
    shell.innerHTML =
      '<header class="retro-top">' +
      '<a class="retro-btn retro-back" href="' + (cfg.back || '../../index.html') + '">◀ SALA GIOCHI</a>' +
      '<div class="retro-buttons">' +
      '<button class="retro-btn" data-act="mute" title="Audio (M)"></button>' +
      '<button class="retro-btn" data-act="crt" title="Effetto CRT (C)">CRT</button>' +
      '<button class="retro-btn" data-act="full" title="Schermo intero (F)">⛶</button>' +
      '</div></header>' +
      '<div class="retro-marquee"><h1 class="retro-title"></h1><div class="retro-era"></div></div>' +
      '<div class="retro-cabinet"><div class="retro-screen"><canvas></canvas><div class="retro-crt"></div></div></div>' +
      '<footer class="retro-help"></footer>';
    document.body.appendChild(shell);
    shell.querySelector('.retro-title').textContent = title;
    shell.querySelector('.retro-era').textContent = "ANNI '" + era + ' • ' + (PALETTES[era] || PALETTES['80']).name.toUpperCase();
    const help = shell.querySelector('.retro-help');
    for (const k in controls) {
      const s = document.createElement('span');
      s.innerHTML = '<kbd></kbd> ';
      s.firstChild.textContent = k;
      s.appendChild(document.createTextNode(controls[k]));
      help.appendChild(s);
    }
    const screen = shell.querySelector('.retro-screen');
    const canvas = shell.querySelector('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    let crtOn = localStorage.getItem('retro.crt') !== '0';
    const setCrt = (on) => { crtOn = on; localStorage.setItem('retro.crt', on ? '1' : '0'); screen.classList.toggle('crt-on', on); };
    setCrt(crtOn);
    Retro.setMuted(muted);
    const toggleFull = () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (screen.requestFullscreen) screen.requestFullscreen();
    };
    shell.querySelector('[data-act="mute"]').onclick = (e) => { Retro.setMuted(!muted); e.currentTarget.blur(); };
    shell.querySelector('[data-act="crt"]').onclick = (e) => { setCrt(!crtOn); e.currentTarget.blur(); };
    shell.querySelector('[data-act="full"]').onclick = (e) => { toggleFull(); e.currentTarget.blur(); };

    function resize() {
      const full = !!document.fullscreenElement;
      const availW = full ? window.innerWidth : Math.min(window.innerWidth - 48, 1100);
      const availH = full ? window.innerHeight : window.innerHeight - 230;
      let s = Math.min(availW / W, availH / H);
      s = s >= 1 ? Math.floor(s) : s;
      s = Math.max(s, 1);
      canvas.style.width = W * s + 'px';
      canvas.style.height = H * s + 'px';
    }
    window.addEventListener('resize', resize);
    document.addEventListener('fullscreenchange', resize);
    resize();

    // --- oggetto gioco ---------------------------------------------------
    const g = {
      id, title, era, W, H, canvas, ctx, pal,
      frame: 0, paused: false,
      scenes: {}, current: null, sceneName: '',
      particles: [],
      _shake: 0, _shakeF: 0, _flashC: null, _flashF: 0, _flashMax: 1, _error: null,
    };

    const col = (c) => (c in pal ? pal[c] : c);
    g.col = col;

    // --- input ---
    g.btn = (b) => !!cur[b];
    g.btnp = (b) => !!pressed[b];

    // --- disegno ---
    g.cls = (c = 'black') => { ctx.fillStyle = col(c); ctx.fillRect(-20, -20, W + 40, H + 40); };
    g.rectfill = (x, y, w, h, c = 'white') => { ctx.fillStyle = col(c); ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    g.rect = (x, y, w, h, c = 'white') => {
      x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
      ctx.fillStyle = col(c);
      ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
      ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
    };
    g.pset = (x, y, c = 'white') => { ctx.fillStyle = col(c); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
    g.line = (x1, y1, x2, y2, c = 'white') => {
      ctx.fillStyle = col(c);
      x1 = Math.round(x1); y1 = Math.round(y1); x2 = Math.round(x2); y2 = Math.round(y2);
      const dx = Math.abs(x2 - x1), dy = -Math.abs(y2 - y1), sx = x1 < x2 ? 1 : -1, sy = y1 < y2 ? 1 : -1;
      let err = dx + dy;
      for (let n = 0; n < 4000; n++) {
        ctx.fillRect(x1, y1, 1, 1);
        if (x1 === x2 && y1 === y2) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x1 += sx; }
        if (e2 <= dx) { err += dx; y1 += sy; }
      }
    };
    g.circfill = (x, y, r, c = 'white') => {
      ctx.fillStyle = col(c);
      x = Math.round(x); y = Math.round(y); r = Math.round(r);
      for (let dy = -r; dy <= r; dy++) {
        const w = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8));
        ctx.fillRect(x - w, y + dy, w * 2 + 1, 1);
      }
    };
    g.circ = (x, y, r, c = 'white') => {
      ctx.fillStyle = col(c);
      x = Math.round(x); y = Math.round(y); r = Math.round(r);
      let px = r, py = 0, err = 1 - r;
      while (px >= py) {
        for (const [a, b] of [[px, py], [py, px], [-py, px], [-px, py], [-px, -py], [-py, -px], [py, -px], [px, -py]]) ctx.fillRect(x + a, y + b, 1, 1);
        py++;
        if (err < 0) err += 2 * py + 1;
        else { px--; err += 2 * (py - px) + 1; }
      }
    };

    // --- testo pixel ---
    g.textWidth = (str, scale = 1) => {
      const s = normalizeText(str);
      return s.length ? (s.length * 4 - 1) * scale : 0;
    };
    g.text = (str, x, y, c = 'white', opts = {}) => {
      const scale = opts.scale || 1;
      const s = normalizeText(str);
      const w = g.textWidth(s, scale);
      if (opts.align === 'center') x -= w / 2;
      else if (opts.align === 'right') x -= w;
      x = Math.round(x); y = Math.round(y);
      const draw = (ox, oy, color) => {
        ctx.fillStyle = col(color);
        for (let i = 0; i < s.length; i++) {
          const glyph = FONT[s[i]] || FONT['?'];
          for (let row = 0; row < 5; row++) {
            const bits = +glyph[row];
            for (let cx = 0; cx < 3; cx++) {
              if (bits & (4 >> cx)) ctx.fillRect(ox + (i * 4 + cx) * scale, oy + row * scale, scale, scale);
            }
          }
        }
      };
      if (opts.shadow) draw(x + scale, y + scale, opts.shadow);
      draw(x, y, c);
      return w;
    };

    // --- sprite da testo ---
    g.sprite = (rows, map = {}) => {
      const keys = Object.assign({}, SPRITE_KEYS, map);
      const h = rows.length, w = Math.max(...rows.map((r) => r.length));
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const c2 = cv.getContext('2d');
      rows.forEach((r, yy) => {
        for (let xx = 0; xx < r.length; xx++) {
          const ch = r[xx];
          if (ch === '.' || ch === ' ') continue;
          c2.fillStyle = col(keys[ch] || ch);
          c2.fillRect(xx, yy, 1, 1);
        }
      });
      return { canvas: cv, w, h };
    };
    g.spr = (sp, x, y, opts = {}) => {
      const sc = opts.scale || 1;
      const fx = opts.flipX ? -1 : 1, fy = opts.flipY ? -1 : 1;
      ctx.save();
      ctx.translate(Math.round(x) + (fx < 0 ? sp.w * sc : 0), Math.round(y) + (fy < 0 ? sp.h * sc : 0));
      ctx.scale(fx * sc, fy * sc);
      if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
      ctx.drawImage(sp.canvas, 0, 0);
      ctx.restore();
    };

    // --- effetti ---
    g.burst = (x, y, o = {}) => {
      const n = o.n || 14, colors = [].concat(o.color || ['yellow', 'orange', 'white']);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = (o.speed || 1.6) * (0.3 + Math.random());
        const life = (o.life || 30) * (0.6 + Math.random() * 0.6);
        g.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life, c: Retro.choose(colors), g: o.gravity || 0, size: o.size || 1 });
      }
    };
    g.shake = (amount = 3, frames = 10) => { g._shake = amount; g._shakeF = frames; };
    g.flash = (c = 'white', frames = 6) => { g._flashC = c; g._flashF = frames; g._flashMax = frames; };
    g.blink = (period = 30) => Math.floor(g.frame / period) % 2 === 0;

    // --- record ---
    const hiKey = 'retro.hi.' + id;
    g.hiscore = () => parseInt(localStorage.getItem(hiKey) || '0', 10);
    g.saveScore = (score) => {
      if (score > g.hiscore()) { localStorage.setItem(hiKey, String(Math.floor(score))); return true; }
      return false;
    };

    // --- scene ---
    g.scene = (name, def) => { g.scenes[name] = def; return g; };
    g.go = (name, ...args) => {
      if (!g.scenes[name]) throw new Error('Scena "' + name + '" non trovata');
      g.sceneName = name;
      g.current = g.scenes[name];
      g.particles = [];
      if (g.current.enter) g.current.enter(g, ...args);
    };

    function showError(err) {
      g._error = err;
      console.error(err);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      g.cls('black');
      g.rectfill(0, 0, W, 9, 'red');
      g.text('OPS! ERRORE NEL GIOCO', 2, 2, 'white');
      const msg = normalizeText(err && err.message ? err.message : String(err));
      const perLine = Math.floor((W - 4) / 4);
      let yy = 14;
      for (let i = 0; i < msg.length && yy < H - 16; i += perLine, yy += 7) g.text(msg.slice(i, i + perLine), 2, yy, 'yellow');
      const where = err && err.stack ? (err.stack.split('\n').find((l) => /game\.js/.test(l)) || '') : '';
      const m = /game\.js:(\d+)/.exec(where);
      if (m) g.text('GAME.JS RIGA ' + m[1], 2, H - 8, 'cyan');
    }

    // --- tasti del motore ---
    window.addEventListener('keydown', (e) => {
      audio();
      const b = CODE_TO_BTN[e.code];
      if (b) { e.preventDefault(); if (!e.repeat) queued.add(b); }
      codesDown.add(e.code);
      if (e.repeat) return;
      if (e.code === 'KeyP' || e.code === 'Escape') { g.paused = !g.paused; Retro.sfx('blip'); }
      if (e.code === 'KeyM') Retro.setMuted(!muted);
      if (e.code === 'KeyC') setCrt(!crtOn);
      if (e.code === 'KeyF') toggleFull();
    });
    window.addEventListener('keyup', (e) => codesDown.delete(e.code));
    window.addEventListener('blur', () => { codesDown.clear(); if (g.current) g.paused = g.sceneName !== 'title' ? true : g.paused; });
    canvas.addEventListener('pointerdown', (e) => { audio(); pointerDown = true; queued.add('start'); queued.add('a'); e.preventDefault(); });
    window.addEventListener('pointerup', () => (pointerDown = false));

    // --- ciclo principale (60 aggiornamenti al secondo) ---
    const STEP = 1000 / 60;
    let last = 0, acc = 0;
    function update() {
      g.frame++;
      if (g.current && g.current.update) g.current.update(g);
      for (const p of g.particles) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life--; }
      g.particles = g.particles.filter((p) => p.life > 0);
      if (g._shakeF > 0) g._shakeF--;
      if (g._flashF > 0) g._flashF--;
    }
    function draw() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (g._shakeF > 0) ctx.translate(Math.round(Retro.rnd(-g._shake, g._shake)), Math.round(Retro.rnd(-g._shake, g._shake)));
      if (g.current && g.current.draw) g.current.draw(g);
      for (const p of g.particles) {
        ctx.globalAlpha = Math.min(1, p.life / p.max * 1.5);
        g.rectfill(p.x, p.y, p.size, p.size, p.c);
      }
      ctx.globalAlpha = 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (g._flashF > 0) {
        ctx.globalAlpha = g._flashF / g._flashMax * 0.7;
        g.rectfill(0, 0, W, H, g._flashC);
        ctx.globalAlpha = 1;
      }
      if (g.paused) {
        ctx.globalAlpha = 0.6; g.rectfill(0, 0, W, H, 'black'); ctx.globalAlpha = 1;
        g.text('PAUSA', W / 2, H / 2 - 8, 'yellow', { scale: 2, align: 'center', shadow: 'red' });
        if (g.blink(30)) g.text('PREMI P PER CONTINUARE', W / 2, H / 2 + 10, 'white', { align: 'center' });
      }
    }
    function loop(now) {
      if (g._error) return;
      try {
        if (!last) last = now;
        acc += Math.min(now - last, 250);
        last = now;
        while (acc >= STEP) {
          pollInput();
          if (g.paused && pressed.start) { g.paused = false; pressed.start = false; }
          if (!g.paused) update();
          endInputFrame();
          acc -= STEP;
        }
        draw();
      } catch (err) { showError(err); return; }
      requestAnimationFrame(loop);
    }

    g.start = (sceneName) => {
      try { g.go(sceneName || Object.keys(g.scenes)[0]); }
      catch (err) { showError(err); return; }
      requestAnimationFrame(loop);
    };

    window.addEventListener('error', (e) => { if (!g._error) showError(e.error || e.message); });
    Retro.current = g;
    return g;
  };

  window.Retro = Retro;
})();
