/* =====================================================================
   MODELLO DI GIOCO — copia questa cartella per iniziare un nuovo gioco.
   Mini-gioco d'esempio: raccogli le monete, evita il fantasmino.
   ===================================================================== */

const g = Retro.create({
  id: '_template',            // ← uguale al nome della cartella
  title: 'NUOVO GIOCO',
  era: '80',                  // '70' | '80' | '90'
  width: 256, height: 224,
  controls: { 'FRECCE': 'MUOVI', 'INVIO': 'INIZIA' },
});

// ---------------- SPRITE (ogni lettera = un colore) ----------------
const EROE = g.sprite([
  '..yyyy..',
  '.yyyyyy.',
  'yykyykyy',
  'yyyyyyyy',
  'yrryyrry',
  'yyrrrryy',
  '.yyyyyy.',
  '..yyyy..',
]);
const MONETA = g.sprite([
  '.oo.',
  'oyyo',
  'oyyo',
  '.oo.',
]);
const FANTASMA = g.sprite([
  '..pppp..',
  '.pppppp.',
  'ppwkpwkp',
  'pppppppp',
  'pppppppp',
  'p.pp.pp.',
]);

// ---------------- STATO DELLA PARTITA ----------------
let eroe, moneta, nemico, punti, record;

function nuovaMoneta() {
  moneta = { x: Retro.rndi(10, g.W - 18), y: Retro.rndi(24, g.H - 18), w: 8, h: 8 };
}

// ---------------- SCENA: TITOLO ----------------
g.scene('title', {
  enter() { Retro.music('C4 E4 G4 E4 F4 A4 C5:2 - G4 E4 C4:2 -', { bpm: 160, vol: 0.1 }); },
  update(g) {
    if (g.btnp('start')) { Retro.stopMusic(); Retro.sfx('start'); g.go('play'); }
  },
  draw(g) {
    g.cls('black');
    g.text(g.title, g.W / 2, 60, 'yellow', { scale: 3, align: 'center', shadow: 'pink' });
    g.spr(EROE, g.W / 2 - 8, 100, { scale: 2 });
    if (g.blink(30)) g.text('PREMI INVIO', g.W / 2, 150, 'white', { align: 'center' });
    g.text('RECORD ' + g.hiscore(), g.W / 2, 200, 'cyan', { align: 'center' });
  },
});

// ---------------- SCENA: PARTITA ----------------
g.scene('play', {
  enter() {
    eroe = { x: g.W / 2 - 4, y: g.H / 2, w: 8, h: 8 };
    nemico = { x: 10, y: 30, w: 8, h: 6, v: 0.6 };
    punti = 0;
    nuovaMoneta();
  },
  update(g) {
    const v = 1.6;
    if (g.btn('left'))  eroe.x -= v;
    if (g.btn('right')) eroe.x += v;
    if (g.btn('up'))    eroe.y -= v;
    if (g.btn('down'))  eroe.y += v;
    eroe.x = Retro.clamp(eroe.x, 0, g.W - eroe.w);
    eroe.y = Retro.clamp(eroe.y, 14, g.H - eroe.h);

    // il fantasma ti insegue (sempre un po' più veloce)
    const a = Math.atan2(eroe.y - nemico.y, eroe.x - nemico.x);
    nemico.x += Math.cos(a) * nemico.v;
    nemico.y += Math.sin(a) * nemico.v;

    if (Retro.overlap(eroe, moneta)) {
      punti += 10;
      nemico.v += 0.05;
      Retro.sfx('coin');
      g.burst(moneta.x + 4, moneta.y + 4, { color: ['yellow', 'orange'] });
      nuovaMoneta();
    }
    if (Retro.overlap(eroe, nemico)) {
      Retro.sfx('explode');
      g.shake(5, 20);
      g.flash('red', 10);
      g.go('over');
    }
  },
  draw(g) {
    g.cls('navy');
    g.rectfill(0, 0, g.W, 11, 'black');
    g.text('PUNTI ' + punti, 4, 3, 'white');
    g.text('REC ' + Math.max(punti, g.hiscore()), g.W - 4, 3, 'cyan', { align: 'right' });
    g.spr(MONETA, moneta.x + 2, moneta.y + 2 + Math.sin(g.frame / 8) * 1.5, { scale: 1 });
    g.spr(FANTASMA, nemico.x, nemico.y);
    g.spr(EROE, eroe.x, eroe.y, { flipX: g.btn('left') });
  },
});

// ---------------- SCENA: GAME OVER ----------------
g.scene('over', {
  enter() { record = g.saveScore(punti); Retro.sfx('lose'); },
  update(g) { if (g.btnp('start')) g.go('title'); },
  draw(g) {
    g.cls('black');
    g.text('GAME OVER', g.W / 2, 70, 'red', { scale: 3, align: 'center', shadow: 'darkgray' });
    g.text('PUNTI ' + punti, g.W / 2, 110, 'white', { scale: 2, align: 'center' });
    if (record && g.blink(15)) g.text('NUOVO RECORD!', g.W / 2, 135, 'yellow', { scale: 2, align: 'center' });
    if (g.blink(30)) g.text('PREMI INVIO', g.W / 2, 180, 'white', { align: 'center' });
  },
});

g.start('title');
