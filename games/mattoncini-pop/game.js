/* =====================================================================
   MATTONCINI POP — puzzle originale a blocchi che cadono (anni '80)
   Incastra i mattoncini-caramella, completa le righe e falle scoppiare!
   ===================================================================== */

const g = Retro.create({
  id: 'mattoncini-pop',
  title: 'MATTONCINI POP',
  era: '80',
  width: 256, height: 224,
  controls: { '← →': 'MUOVI', '↑': 'RUOTA', 'X': 'RUOTA AL CONTRARIO', '↓': 'GIÙ VELOCE', 'SPAZIO': 'GIÙ DI COLPO', 'INVIO': 'INIZIA' },
});

// ---------------- COSTANTI ----------------
const COLS = 10, ROWS = 20, CELL = 10;
const BX = 78, BY = 12;                     // angolo in alto a sinistra del campo
const PEZZI = {
  I: { c: 'pink',   m: ['....', 'XXXX', '....', '....'] },
  O: { c: 'cyan',   m: ['XX', 'XX'] },
  T: { c: 'yellow', m: ['.X.', 'XXX', '...'] },
  S: { c: 'orange', m: ['.XX', 'XX.', '...'] },
  Z: { c: 'lime',   m: ['XX.', '.XX', '...'] },
  J: { c: 'red',    m: ['X..', 'XXX', '...'] },
  L: { c: 'purple', m: ['..X', 'XXX', '...'] },
};
const PUNTI_RIGHE = [0, 100, 300, 500, 800];
const SCRITTE = ['', 'POP!', 'DOPPIO POP!', 'TRIPLO POP!', 'SUPER POP!'];
const COLORI_TITOLO = ['pink', 'cyan', 'yellow', 'orange', 'lime', 'red', 'purple'];

// Musichetta originale: melodia + basso (32 ottavi ciascuno)
const MELODIA = 'E5 - G5 E5 D5 C5 D5 E5 C5:2 A4 - C5 D5 E5:2 G5 - A5 G5 E5 C5 D5 - E5 D5 C5:2 A4:2 -:2';
const BASSO = 'A2:2 A3:2 A2:2 A3:2 F2:2 F3:2 F2:2 F3:2 C3:2 C4:2 C3:2 C4:2 G2:2 G3:2 E3:2 G3:2';
function musica(livello) {
  Retro.music([
    { notes: MELODIA, wave: 'square', vol: 0.09 },
    { notes: BASSO, wave: 'triangle', vol: 0.16 },
  ], { bpm: Math.min(130 + livello * 8, 230) });
}

// ---------------- AIUTANTI ----------------
const toMatrix = (rows) => rows.map((r) => [...r].map((ch) => (ch === 'X' ? 1 : 0)));
function ruota(m, dir) {
  const n = m.length;
  return m.map((_, y) => m.map((__, x) => (dir > 0 ? m[n - 1 - x][y] : m[x][n - 1 - y])));
}

function blocco(x, y, c, alpha = 1) {
  const ctx = g.ctx;
  ctx.globalAlpha = alpha;
  g.rectfill(x, y, CELL, CELL, c);
  ctx.globalAlpha = alpha * 0.5;
  g.rectfill(x + 1, y + 1, CELL - 3, 2, 'white');       // riflesso in alto
  g.rectfill(x + 1, y + 1, 2, CELL - 3, 'white');       // riflesso a sinistra
  ctx.globalAlpha = alpha * 0.4;
  g.rectfill(x + 1, y + CELL - 2, CELL - 1, 2, 'black'); // ombra in basso
  g.rectfill(x + CELL - 2, y + 1, 2, CELL - 1, 'black'); // ombra a destra
  ctx.globalAlpha = alpha;
  g.pset(x + 2, y + 2, 'white');                        // luccichio
  ctx.globalAlpha = 1;
}

// ---------------- BOMBE ----------------
// Nel pezzo la casella-bomba vale 2 (invece di 1); nel campo è salvata come 'B:<colore>'.
const eBomba = (cella) => typeof cella === 'string' && cella.startsWith('B:');
const colore = (cella) => (eBomba(cella) ? cella.slice(2) : cella);

function bomba(x, y) {                       // disegnata sopra un blocco 10x10
  g.circfill(x + 5, y + 6, 3, 'black');
  g.pset(x + 3, y + 4, 'gray');
  g.pset(x + 4, y + 4, 'gray');
  g.pset(x + 7, y + 2, 'brown');
  g.pset(x + 8, y + 1, ['yellow', 'red', 'white', 'orange'][Math.floor(g.frame / 4) % 4]); // miccia
}

function cella(x, y, c) {                    // un blocco del campo (normale o bomba)
  blocco(x, y, colore(c));
  if (eBomba(c)) bomba(x, y);
}

function disegnaPezzo(m, px, py, c, size = CELL) {
  m.forEach((row, cy) => row.forEach((v, cx) => {
    if (!v) return;
    const x = px + cx * size, y = py + cy * size;
    if (size === CELL) { blocco(x, y, c); if (v === 2) bomba(x, y); }
    else {
      g.rectfill(x, y, size - 1, size - 1, c);
      if (v === 2) { g.rectfill(x + 1, y + 1, size - 3, size - 3, 'black'); g.pset(x + size - 2, y, g.blink(6) ? 'yellow' : 'red'); }
      else g.pset(x + 1, y + 1, 'white');
    }
  }));
}

// stelle sullo sfondo
const stelle = Array.from({ length: 45 }, () => ({ x: Retro.rnd(256), y: Retro.rnd(224), v: Retro.rnd(0.1, 0.5), c: Retro.choose(['white', 'cyan', 'pink', 'gray']) }));
function sfondo() {
  g.cls('black');
  for (const s of stelle) {
    s.y += s.v; if (s.y > g.H) { s.y = 0; s.x = Retro.rnd(g.W); }
    g.pset(s.x, s.y, s.c);
  }
}

// ---------------- STATO DELLA PARTITA ----------------
let campo, pezzo, coda, sacchetto, punti, righe, livello, combo, contaPezzi;
let cadutaT, bloccoT, mosseBlocco, dasDir, dasT, pulizia, morte, scritte;

function prossimoTipo() {
  if (!sacchetto || sacchetto.length === 0) {
    sacchetto = Object.keys(PEZZI);
    for (let i = sacchetto.length - 1; i > 0; i--) { const j = Retro.rndi(i + 1); [sacchetto[i], sacchetto[j]] = [sacchetto[j], sacchetto[i]]; }
  }
  return sacchetto.pop();
}

function urta(m, px, py) {
  for (let cy = 0; cy < m.length; cy++) for (let cx = 0; cx < m.length; cx++) {
    if (!m[cy][cx]) continue;
    const x = px + cx, y = py + cy;
    if (x < 0 || x >= COLS || y >= ROWS) return true;
    if (y >= 0 && campo[y][x]) return true;
  }
  return false;
}

// un pezzo in arrivo: ogni 7 pezzi uno contiene una bomba (il primo presto, per farla scoprire)
function nuovoElemento() {
  contaPezzi++;
  const tipo = prossimoTipo();
  const m = toMatrix(PEZZI[tipo].m);
  if (contaPezzi % 7 === 4) {
    const piene = [];
    m.forEach((row, y) => row.forEach((v, x) => { if (v) piene.push([x, y]); }));
    const [bx, by] = Retro.choose(piene);
    m[by][bx] = 2;
  }
  return { tipo, m };
}

function nuovoPezzo() {
  const { tipo, m } = coda.shift();
  coda.push(nuovoElemento());
  pezzo = { tipo, m, c: PEZZI[tipo].c, x: Math.floor((COLS - m.length) / 2), y: tipo === 'I' ? -1 : 0 };
  if (m.some((row) => row.includes(2))) Retro.tone({ freq: 880, to: 1200, dur: 0.15, wave: 'square', vol: 0.15 }); // avviso bomba
  cadutaT = 0; bloccoT = 0; mosseBlocco = 0;
  if (urta(pezzo.m, pezzo.x, pezzo.y)) { morte = 0; Retro.stopMusic(); Retro.sfx('explode'); g.shake(4, 20); }
}

function velocita() { return Math.max(3, 48 - (livello - 1) * 5); } // frame per scendere di una riga

function toccaTerra() { return urta(pezzo.m, pezzo.x, pezzo.y + 1); }
function resetBlocco() { if (toccaTerra() && mosseBlocco < 15) { bloccoT = 0; mosseBlocco++; } }

function muovi(dir) {
  if (!urta(pezzo.m, pezzo.x + dir, pezzo.y)) {
    pezzo.x += dir; resetBlocco();
    Retro.tone({ freq: 330, dur: 0.03, vol: 0.12 });
  }
}

function ruotaPezzo(dir) {
  if (pezzo.tipo === 'O') return;
  const m = ruota(pezzo.m, dir);
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1]]) {
    if (!urta(m, pezzo.x + dx, pezzo.y + dy)) {
      pezzo.m = m; pezzo.x += dx; pezzo.y += dy; resetBlocco();
      Retro.tone({ freq: 520, to: 780, dur: 0.05, vol: 0.15, wave: 'triangle' });
      return;
    }
  }
}

function yFantasma() { let y = pezzo.y; while (!urta(pezzo.m, pezzo.x, y + 1)) y++; return y; }

function posa() {
  let fuori = false;
  pezzo.m.forEach((row, cy) => row.forEach((v, cx) => {
    if (!v) return;
    const y = pezzo.y + cy;
    if (y < 0) fuori = true; else campo[y][pezzo.x + cx] = v === 2 ? 'B:' + pezzo.c : pezzo.c;
  }));
  if (fuori) { pezzo = null; morte = 0; Retro.stopMusic(); Retro.sfx('explode'); g.shake(4, 20); return; }
  Retro.tone({ freq: 140, to: 90, dur: 0.07, wave: 'triangle', vol: 0.35 });

  const piene = [];
  for (let y = 0; y < ROWS; y++) if (campo[y].every((c) => c)) piene.push(y);
  if (piene.length) {
    // --- le bombe nelle righe piene esplodono (anche a catena) ---
    const daEsplodere = [];
    for (const y of piene) for (let x = 0; x < COLS; x++) if (eBomba(campo[y][x])) daEsplodere.push([x, y]);
    const esplose = [], distrutti = new Set(), viste = new Set(daEsplodere.map(([x, y]) => x + ',' + y));
    while (daEsplodere.length) {
      const [bx, by] = daEsplodere.shift();
      esplose.push([bx, by]);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) {   // raggio: 5 larghe x 3 alte
        const x = bx + dx, y = by + dy, k = x + ',' + y;
        if (x < 0 || x >= COLS || y < 0 || y >= ROWS || piene.includes(y) || !campo[y][x] || distrutti.has(k)) continue;
        distrutti.add(k);
        if (eBomba(campo[y][x]) && !viste.has(k)) { viste.add(k); daEsplodere.push([x, y]); } // reazione a catena!
      }
    }
    const boom = [...distrutti].map((k) => k.split(',').map(Number));

    pulizia = { righe: piene, t: esplose.length ? 30 : 18, boom, esplose, durata: esplose.length ? 30 : 18 };
    pezzo = null;
    combo++;
    const n = piene.length;
    let guadagno = PUNTI_RIGHE[n] * livello + (combo > 1 ? 50 * (combo - 1) * livello : 0) + boom.length * 25 * livello;
    punti += guadagno;
    const ym = BY + piene[0] * CELL;

    if (esplose.length) {
      for (const [x, y] of esplose) {
        const cx = BX + x * CELL + 5, cy = BY + y * CELL + 5;
        g.burst(cx, cy, { color: ['yellow', 'orange', 'red', 'white'], n: 40, speed: 3, life: 45, gravity: 0.04, size: 2 });
        scritte.push({ txt: 'BOOM!', x: cx, y: cy - 8, t: 70, c: 'orange', s: 2 });
      }
      for (const [x, y] of boom) g.burst(BX + x * CELL + 5, BY + y * CELL + 5, { color: [colore(campo[y][x]), 'orange'], n: 5, speed: 2, life: 35, gravity: 0.08 });
      if (esplose.length > 1) scritte.push({ txt: 'CATENA X' + esplose.length + '!', x: BX + COLS * CELL / 2, y: BY + 40, t: 90, c: 'yellow', s: 2 });
      Retro.sfx('explode');
      esplose.forEach((_, i) => i && Retro.tone({ noise: true, freq: 200, dur: 0.4, vol: 0.5, delay: i * 0.12 }));
      g.shake(5 + esplose.length, 24);
      g.flash('orange', 12);
    }
    scritte.push({ txt: SCRITTE[n], x: BX + COLS * CELL / 2, y: ym, t: 60, c: n === 4 ? 'yellow' : 'white', s: n === 4 ? 2 : 1 });
    scritte.push({ txt: '+' + guadagno, x: BX + COLS * CELL / 2, y: ym + (n === 4 ? 14 : 9), t: 60, c: 'cyan', s: 1 });
    if (combo > 1) scritte.push({ txt: 'COMBO X' + combo, x: BX + COLS * CELL / 2, y: ym - 10, t: 60, c: 'pink', s: 1 });
    for (const y of piene) for (let x = 0; x < COLS; x++) {
      g.burst(BX + x * CELL + 5, BY + y * CELL + 5, { color: [colore(campo[y][x]), 'white'], n: 4, speed: 1.8, life: 35, gravity: 0.06 });
    }
    if (n === 4) { Retro.sfx('powerup'); Retro.sfx('explode'); g.shake(5, 18); g.flash('pink', 10); }
    else { [523, 659, 784, 1047].slice(0, n + 1).forEach((f, i) => Retro.tone({ freq: f, dur: 0.09, wave: 'square', vol: 0.3, delay: i * 0.05 })); g.shake(n, 6); }
  } else {
    combo = 0;
    nuovoPezzo();
  }
}

function togliRighe() {
  const prima = Math.floor(righe / 10);
  for (const [x, y] of pulizia.boom) campo[y][x] = null;   // blocchi distrutti dalle bombe
  for (const y of pulizia.righe) { campo.splice(y, 1); campo.unshift(Array(COLS).fill(null)); }
  righe += pulizia.righe.length;
  pulizia = null;
  if (Math.floor(righe / 10) > prima) {
    livello++;
    Retro.sfx('start');
    g.flash('white', 8);
    scritte.push({ txt: 'LIVELLO ' + livello + '!', x: BX + COLS * CELL / 2, y: BY + 80, t: 90, c: 'lime', s: 2 });
    musica(livello);
  }
  nuovoPezzo();
}

// ---------------- SCENA: TITOLO ----------------
const pioggia = Array.from({ length: 14 }, () => ({ x: Retro.rndi(0, 24) * CELL + 8, y: Retro.rnd(-224, 0), v: Retro.rnd(0.4, 1.2), c: Retro.choose(COLORI_TITOLO) }));

g.scene('title', {
  enter() { Retro.stopMusic(); },
  update(g) {
    for (const b of pioggia) { b.y += b.v; if (b.y > g.H) { b.y = -CELL; b.c = Retro.choose(COLORI_TITOLO); } }
    if (g.btnp('start') || g.btnp('a')) { Retro.sfx('start'); g.go('play'); }
  },
  draw(g) {
    sfondo();
    for (const b of pioggia) blocco(b.x, Math.round(b.y), b.c, 0.35);
    // logo con lettere che rimbalzano a colori diversi
    const parola = 'MATTONCINI';
    const w = g.textWidth(parola, 3);
    [...parola].forEach((ch, i) => {
      const y = 46 + Math.round(Math.sin(g.frame / 10 + i * 0.6) * 3);
      g.text(ch, g.W / 2 - w / 2 + i * 12, y, COLORI_TITOLO[i % 7], { scale: 3, shadow: 'navy' });
    });
    g.text('POP!', g.W / 2, 72, 'white', { scale: 5, align: 'center', shadow: 'pink' });
    if (g.blink(30)) g.text('PREMI INVIO', g.W / 2, 128, 'yellow', { scale: 2, align: 'center', shadow: 'red' });
    g.text('INCASTRA I MATTONCINI', g.W / 2, 156, 'cyan', { align: 'center' });
    g.text('E FAI SCOPPIARE LE RIGHE!', g.W / 2, 164, 'cyan', { align: 'center' });
    blocco(g.W / 2 - 66, 174, 'red'); bomba(g.W / 2 - 66, 174);
    g.text('LE BOMBE FANNO BOOM!', g.W / 2 + 6, 177, 'orange', { align: 'center' });
    g.text('RECORD ' + g.hiscore(), g.W / 2, 196, 'white', { align: 'center' });
  },
});

// ---------------- SCENA: PARTITA ----------------
g.scene('play', {
  enter() {
    campo = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    sacchetto = null;
    contaPezzi = 0;
    coda = [nuovoElemento(), nuovoElemento(), nuovoElemento(), nuovoElemento()];
    punti = 0; righe = 0; livello = 1; combo = 0;
    dasDir = 0; dasT = 0; pulizia = null; morte = null; scritte = [];
    nuovoPezzo();
    musica(1);
  },
  update(g) {
    for (const s of scritte) { s.t--; s.y -= 0.3; }
    scritte = scritte.filter((s) => s.t > 0);

    // animazione di fine partita: il campo si riempie di grigio dal basso
    if (morte !== null) {
      morte++;
      const r = ROWS - 1 - Math.floor(morte / 3);
      if (r >= 0 && morte % 3 === 0) { campo[r] = campo[r].map((c) => (c ? 'darkgray' : null)); Retro.tone({ freq: 200 + r * 15, dur: 0.04, vol: 0.15 }); }
      if (morte > ROWS * 3 + 40) g.go('over');
      return;
    }
    if (pulizia) { if (--pulizia.t <= 0) togliRighe(); return; }
    if (!pezzo) return;

    // movimento orizzontale con ripetizione automatica
    const dir = g.btn('left') ? -1 : g.btn('right') ? 1 : 0;
    if (g.btnp('left')) { muovi(-1); dasDir = -1; dasT = 0; }
    else if (g.btnp('right')) { muovi(1); dasDir = 1; dasT = 0; }
    else if (dir !== 0 && dir === dasDir) { dasT++; if (dasT > 10 && dasT % 3 === 0) muovi(dir); }
    else { dasDir = dir; dasT = 0; }

    if (g.btnp('up')) ruotaPezzo(1);
    if (g.btnp('b')) ruotaPezzo(-1);

    // giù di colpo
    if (g.btnp('a')) {
      const gy = yFantasma();
      punti += (gy - pezzo.y) * 2;
      for (let cx = 0; cx < pezzo.m.length; cx++) {
        if (pezzo.m.some((row) => row[cx])) g.burst(BX + (pezzo.x + cx) * CELL + 5, BY + (gy + pezzo.m.length - 1) * CELL, { color: [pezzo.c, 'white'], n: 3, speed: 0.8, life: 15 });
      }
      pezzo.y = gy;
      g.shake(2, 5);
      Retro.tone({ freq: 600, to: 80, dur: 0.12, wave: 'sawtooth', vol: 0.2 });
      posa();
      return;
    }

    // gravità (più veloce tenendo premuto giù)
    const veloce = g.btn('down');
    cadutaT++;
    if (cadutaT >= (veloce ? Math.min(2, velocita()) : velocita())) {
      cadutaT = 0;
      if (!toccaTerra()) { pezzo.y++; if (veloce) punti += 1; }
    }
    if (toccaTerra()) { bloccoT++; if (bloccoT >= 30 || (veloce && bloccoT >= 8)) posa(); }
    else bloccoT = 0;
  },
  draw(g) {
    sfondo();

    // cornice e campo
    g.rectfill(BX - 3, BY - 3, COLS * CELL + 6, ROWS * CELL + 6, 'pink');
    g.rectfill(BX - 2, BY - 2, COLS * CELL + 4, ROWS * CELL + 4, 'purple');
    g.rectfill(BX, BY, COLS * CELL, ROWS * CELL, 'navy');
    for (let y = 1; y < ROWS; y++) for (let x = 1; x < COLS; x++) g.pset(BX + x * CELL, BY + y * CELL, 'darkgray');

    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const c = campo[y][x];
      if (!c) continue;
      if (pulizia && pulizia.righe.includes(y)) {
        blocco(BX + x * CELL, BY + y * CELL, Math.floor(pulizia.t / 3) % 2 ? 'white' : colore(c));
      } else if (pulizia && pulizia.boom.some(([bx, by]) => bx === x && by === y)) {
        blocco(BX + x * CELL, BY + y * CELL, ['orange', 'red', 'yellow'][Math.floor(pulizia.t / 2) % 3]);
      } else cella(BX + x * CELL, BY + y * CELL, c);
    }

    // onde d'urto delle esplosioni
    if (pulizia) for (const [x, y] of pulizia.esplose) {
      const r = (pulizia.durata - pulizia.t) * 1.6;
      g.circ(BX + x * CELL + 5, BY + y * CELL + 5, r, 'yellow');
      if (r > 4) g.circ(BX + x * CELL + 5, BY + y * CELL + 5, r - 4, 'orange');
    }

    if (pezzo && morte === null) {
      // sagoma fantasma
      const gy = yFantasma();
      pezzo.m.forEach((row, cy) => row.forEach((v, cx) => {
        if (v && gy + cy >= 0) g.rect(BX + (pezzo.x + cx) * CELL + 1, BY + (gy + cy) * CELL + 1, CELL - 2, CELL - 2, pezzo.c);
      }));
      pezzo.m.forEach((row, cy) => row.forEach((v, cx) => {
        if (!v || pezzo.y + cy < 0) return;
        blocco(BX + (pezzo.x + cx) * CELL, BY + (pezzo.y + cy) * CELL, pezzo.c);
        if (v === 2) bomba(BX + (pezzo.x + cx) * CELL, BY + (pezzo.y + cy) * CELL);
      }));
    }

    // pannello sinistro: prossimi pezzi
    g.text('PROSSIMI', 39, 14, 'yellow', { align: 'center' });
    g.rect(6, 22, 66, 120, 'darkgray');
    coda.slice(0, 3).forEach(({ tipo, m }, i) => {
      const size = i === 0 ? 8 : 6;
      const used = m.filter((r) => r.some((v) => v)).length;
      const off = m.findIndex((r) => r.some((v) => v));
      const wcols = m[0].map((_, x) => m.some((r) => r[x])).filter(Boolean).length;
      const firstCol = m[0].map((_, x) => m.some((r) => r[x])).indexOf(true);
      const cx = 39 - (wcols * size) / 2 - firstCol * size;
      const cy = [44, 84, 118][i] - (used * size) / 2 - off * size;
      disegnaPezzo(m, cx, cy, PEZZI[tipo].c, size);
    });

    // pannello destro: punteggi
    const px = 184;
    const voce = (etichetta, valore, y, c) => { g.text(etichetta, px, y, 'gray'); g.text(String(valore), px, y + 8, c, { scale: 2 }); };
    voce('PUNTI', punti, 14, 'white');
    voce('RIGHE', righe, 44, 'cyan');
    voce('LIVELLO', livello, 74, 'lime');
    voce('RECORD', Math.max(punti, g.hiscore()), 104, 'yellow');
    if (combo > 1) g.text('COMBO X' + combo, px, 136, g.blink(8) ? 'pink' : 'white');

    // scritte volanti
    for (const s of scritte) {
      g.ctx.globalAlpha = Math.min(1, s.t / 20);
      g.text(s.txt, s.x, s.y, s.c, { scale: s.s, align: 'center', shadow: 'black' });
      g.ctx.globalAlpha = 1;
    }
  },
});

// ---------------- SCENA: GAME OVER ----------------
let nuovoRecord = false;
g.scene('over', {
  enter() { nuovoRecord = g.saveScore(punti); Retro.sfx('lose'); },
  update(g) {
    if (g.frame % 6 === 0 && nuovoRecord) g.burst(Retro.rnd(g.W), Retro.rnd(40, 120), { color: COLORI_TITOLO, n: 6 });
    if (g.btnp('start')) { Retro.sfx('start'); g.go('play'); }
    if (g.btnp('b')) g.go('title');
  },
  draw(g) {
    sfondo();
    g.text('GAME OVER', g.W / 2, 40, 'red', { scale: 4, align: 'center', shadow: 'purple' });
    g.text('PUNTI', g.W / 2, 82, 'gray', { align: 'center' });
    g.text(String(punti), g.W / 2, 92, 'white', { scale: 3, align: 'center' });
    g.text('RIGHE ' + righe + '   LIVELLO ' + livello, g.W / 2, 120, 'cyan', { align: 'center' });
    if (nuovoRecord) { if (g.blink(12)) g.text('NUOVO RECORD!', g.W / 2, 140, 'yellow', { scale: 2, align: 'center', shadow: 'red' }); }
    else g.text('RECORD ' + g.hiscore(), g.W / 2, 144, 'yellow', { align: 'center' });
    if (g.blink(30)) g.text('INVIO: RIGIOCA', g.W / 2, 178, 'white', { align: 'center' });
    g.text('X: TITOLO', g.W / 2, 190, 'gray', { align: 'center' });
  },
});

g.start('title');
