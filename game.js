'use strict';
// ====== PERSONALIZE HERE ======
const CONFIG = {
  artist: 'J-Tolb',          // e.g. 'YOUR PARTNER'S RAP NAME' (shown on title + results)
  winMsg: 'WINNER! I love you!',          // optional line on results screen
  song: 'music/get-in-the-game.mp3',
  fallbackDuration: 115
};
// ==============================
const W = 800, H = 400, GY = 180, GX0 = 150, GX1 = 650, FALL = 470;
const $ = id => document.getElementById(id), cv = $('c'), ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;
const R = Math.random, sg = v => v < 0 ? -1 : 1;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---- assets (missing files silently fall back to placeholder drawings) ----
const IMG = {};
const POSES = { player: 'idle run jump shoot melee hurt', grunt: 'idle run shoot hurt fall', fighter: 'idle run attack hurt fall',
  shooter: 'idle run shoot hurt fall', heavy: 'idle run attack shoot hurt fall' };
const UP = [
  { id: 'rapid', name: 'RAPID FIRE', col: '#ff3b3b', l: 'R' }, { id: 'power', name: 'POWER SHOT', col: '#ff9d00', l: 'P' },
  { id: 'shield', name: 'SHIELD', col: '#33c2ff', l: 'S' }, { id: 'superjump', name: 'SUPER JUMP', col: '#7dff4a', l: 'J' },
  { id: 'blast', name: 'BLAST', col: '#ffe600', l: 'B' }, { id: 'precision', name: 'PRECISION', col: '#c056ff', l: 'T' },
  { id: 'burning', name: 'BURNING BULLETS', col: '#ff5a00', l: 'F' }, { id: 'magnet', name: 'MAGNET', col: '#ff4fa8', l: 'M' }];
const names = ['island', 'bullet_player', 'bullet_power', 'bullet_burning', 'bullet_enemy'];
for (const k in POSES) POSES[k].split(' ').forEach(p => names.push(k + '_' + p));
UP.forEach(u => names.push('upgrade_' + u.id));
names.forEach(n => { const i = new Image(); i.onload = () => { IMG[n] = i; if (n === 'island') trim(i); }; i.src = 'assets/' + n + '.png'; });
function trim(i) { // find the visible part of island.png so empty margins don't matter
  try { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let a = c.width, b = c.height, e = -1, f = -1;
    for (let y = 0; y < c.height; y++) for (let u = 0; u < c.width; u++) if (d[(y * c.width + u) * 4 + 3] > 10) { if (u < a) a = u; if (u > e) e = u; if (y < b) b = y; if (y > f) f = y; }
    if (e >= a) IMG.isBox = [a, b, e - a + 1, f - b + 1]; } catch (_) { } }

const DIFF = {
  easy: { hp: .5, spd: .65, cd: 1.8, spawn: 5.5, max: 2, hw: 4 },
  hard: { hp: 1, spd: 1, cd: 1.1, spawn: 3.5, max: 2, hw: 12 } };
const ED = {
  grunt: { hp: 3, spd: 55, s: 1, col: '#ff4444', res: 0 }, fighter: { hp: 5, spd: 100, s: 1, col: '#ff9900', res: 0 },
  shooter: { hp: 4, spd: 70, s: 1, col: '#44aaff', res: 0 }, heavy: { hp: 14, spd: 38, s: 1.5, col: '#aa44ff', res: .6 } };

// ---- audio ----
const audio = new Audio(CONFIG.song); audio.preload = 'auto';
let diff = 'easy', S = 'title', G = null, clockNow = 0;
const stars = Array.from({ length: 90 }, () => [R() * W | 0, R() * H | 0, R() < .25 ? 3 : 2, R() < .5]);

// ---- storage ----
const hiGet = d => { try { return +localStorage.getItem('gitg_hi_' + d) || 0; } catch (e) { return 0; } };
const hiSet = (d, v) => { try { localStorage.setItem('gitg_hi_' + d, v); } catch (e) { } };
function showHi() { $('hi').textContent = 'HIGH SCORES  Easy: ' + hiGet('easy') + '   Hard: ' + hiGet('hard'); }

// ---- game setup ----
const HPMAX = 40;
const mkP = () => ({ x: 400, y: -30, vx: 0, kx: 0, vy: 0, hp: HPMAX, face: 1, g: false, inv: 0, sT: 0, mT: 0, hT: 0, cS: 0, cM: 0, sh: false, dead: false });
function newGame() {
  const dur = CONFIG.fallbackDuration, ups = shuffle(UP.slice()).slice(0, 4);
  G = { D: DIFF[diff], clock: 0, T: 0, intro: 5, phase: 'intro', dur, am: false, P: mkP(), E: [], B: [], pa: [], tx: [], it: [],
    fx: {}, sched: ups.map((u, i) => ({ u, t: 10 + (dur - 35) * (i + R() * .7) / 4 })), spawnT: 1.5,
    st: { d: 0, k: 0, o: 0, t: 0 }, resp: 0, shake: 0, endT: 0, over: false, banner: null, ring: [] };
}
const score = () => Math.max(0, G.st.d * 10 + G.st.k * 100 + G.st.o * 150 - G.st.t * 25);

function startRun() {
  audio.play().then(() => { audio.pause(); audio.currentTime = 0; }).catch(() => { }); // unlock audio inside the tap
  newGame(); S = 'play'; $('title').classList.add('hidden'); $('results').classList.add('hidden');
}
function startSong() {
  G.phase = 'play'; audio.currentTime = 0;
  audio.onended = () => { if (G && !G.over) endGame('song'); };
  const p = audio.play(); if (p) p.then(() => { G.am = true; if (isFinite(audio.duration) && audio.duration > 5) G.dur = audio.duration; }).catch(() => { G.am = false; });
}
function endGame(why) {
  if (G.over) return; G.over = true; audio.pause(); G.why = why; G.endT = why === 'song' ? .3 : .8;
}
function showResults() {
  S = 'results'; const sc = score(), old = hiGet(diff), nw = sc > old; if (nw) hiSet(diff, sc);
  $('rTitle').textContent = G.why === 'song' ? 'YOU MADE IT!' : 'GAME OVER';
  $('rMsg').textContent = G.why === 'song' ? (CONFIG.winMsg || '') : 'Get back in the game!';
  $('rD').textContent = G.st.d; $('rK').textContent = G.st.k; $('rO').textContent = G.st.o; $('rT').textContent = G.st.t; $('rS').textContent = sc;
  $('rH').textContent = (nw ? 'NEW HIGH SCORE! ' : 'Best (' + diff + '): ' + old);
  $('results').classList.remove('hidden');
}

// ---- effects ----
function burst(x, y, col, n, sp, life) { for (let i = 0; i < n; i++) { const a = R() * 6.28, v = R() * sp; G.pa.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: life || .4, m: life || .4, col, s: 2 + R() * 3 }); } }
function flt(x, y, s, col) { G.tx.push({ x, y, s, col, l: 1 }); }

// ---- combat ----
function dmgEnemy(e, d, dir, kx, ky, burn) {
  d = Math.min(d, e.hp); if (d <= 0) return;
  e.hp -= d; G.st.d += d; e.ll = G.clock; e.stun = e.t === 'heavy' ? .08 : .25; if (burn) { e.burn = 2.4; e.bt = .8; }
  if (kx) { e.kx = dir * kx * (1 - e.res); e.vy = -ky * (1 - e.res * .5); e.g = false; }
  burst(e.x, e.y - 28 * e.s, '#fff', 5, 120, .25); flt(e.x, e.y - 60 * e.s, '+' + d * 10, '#fff');
  if (e.hp <= 0) { e.dead = true; G.st.k++; burst(e.x, e.y - 24, ED[e.t].col, 22, 220, .6); flt(e.x, e.y - 76 * e.s, '+100', '#ffd84a'); }
}
function hurtP(d, dir, kb) {
  const P = G.P; if (P.dead || P.inv > 0 || G.phase !== 'play') return;
  if (P.sh) { P.sh = false; P.inv = .6; flt(P.x, P.y - 60, 'BLOCKED', '#33c2ff'); burst(P.x, P.y - 28, '#33c2ff', 14, 160); return; }
  d = Math.min(d, P.hp); P.hp -= d; G.st.t += d; P.hT = .3; P.inv = .8; P.kx = dir * kb; P.vy = -200; P.g = false; G.shake = .2;
  flt(P.x, P.y - 60, '-' + d * 25, '#f44'); burst(P.x, P.y - 28, '#f44', 8, 140);
  if (P.hp <= 0) loseLife();
}
function loseLife() { // health reached zero: game over
  const P = G.P; if (P.dead) return; P.dead = true; burst(P.x, Math.min(P.y, FALL - 20) - 24, '#fff', 30, 260, .7); endGame('dead');
}
function fell() { // falling off the island costs one heart, then you respawn on top
  const P = G.P, d = Math.min(HPMAX / 4, P.hp); P.hp -= d; G.st.t += d; flt(P.x, FALL - 30, 'FELL!', '#f44');
  if (P.hp <= 0) { loseLife(); return; }
  P.dead = true; G.resp = 1; burst(P.x, FALL - 40, '#fff', 20, 200, .5);
}
function shootAt(x, y) {
  const P = G.P; if (P.dead || P.cS > 0 || G.phase !== 'play' && G.phase !== 'intro') return;
  let tg = null, bd = 70; G.E.forEach(e => { const d = Math.hypot(e.x - x, e.y - 28 * e.s - y); if (d < bd) { bd = d; tg = e; } });
  const tx = tg ? tg.x : x, ty = tg ? tg.y - 28 * tg.s : y, f = G.fx;
  P.face = tx >= P.x ? 1 : -1;
  let a = Math.atan2(ty - (P.y - 30), tx - P.x); if (!f.precision) a += (R() - .5) * .22;
  const v = f.precision ? 760 : 520, gx = P.x + P.face * 22, gy = P.y - 30;
  G.B.push({ x: gx, y: gy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, d: f.power ? 2 : 1, o: 0, l: 1.3, burn: !!f.burning, col: f.burning ? '#ff5a00' : f.power ? '#ff9d00' : '#ffe94a' });
  P.cS = f.rapid ? .16 : .4; P.sT = .15; burst(gx + P.face * 6, gy, '#fff2a0', 6, 140, .12);
}
function melee() {
  const P = G.P; if (P.dead || P.cM > 0) return; P.cM = .55; P.mT = .22;
  let n = null, bd = 80; G.E.forEach(e => { const d = Math.abs(e.x - P.x); if (d < bd && Math.abs(e.y - P.y) < 50) { bd = d; n = e; } });
  if (n) P.face = n.x >= P.x ? 1 : -1;
  G.E.forEach(e => { const dx = (e.x - P.x) * P.face; if (dx > -12 && dx < 62 + 10 * e.s && Math.abs(e.y - P.y) < 50) dmgEnemy(e, 3, P.face, 460, 280); });
  burst(P.x + P.face * 34, P.y - 30, '#fff', 8, 160, .18); G.shake = .12;
}
function blast() {
  const P = G.P; G.ring.push({ x: P.x, y: P.y - 28, r: 10, l: .4 }); G.shake = .4; burst(P.x, P.y - 28, '#ffe600', 30, 300, .5);
  G.E.forEach(e => { if (Math.hypot(e.x - P.x, e.y - P.y) < 170) dmgEnemy(e, 2, sg(e.x - P.x), 540, 300); });
}
function pickup(it) {
  const u = it.u, P = G.P; G.banner = { s: u.name + '!', col: u.col, t: 1.6 }; burst(it.x, it.y, u.col, 18, 200, .5);
  if (u.id === 'shield') P.sh = true; else if (u.id === 'blast') blast(); else G.fx[u.id] = 10;
}
function spawnEnemy() {
  const w = { grunt: 45, fighter: 25, shooter: 25, heavy: G.T > 30 ? G.D.hw : 0 }; for (const k in w) { if (G.E.some(e => e.t === k)) w[k] *= .2; if (G.last === k) w[k] *= .3; } let tot = 0; for (const k in w) tot += w[k];
  let r = R() * tot, t = 'grunt'; for (const k in w) { if ((r -= w[k]) < 0) { t = k; break; } }
  const d = ED[t]; G.last = t;
  G.E.push({ t, x: GX0 + 40 + R() * (GX1 - GX0 - 80), y: -40, py: -40, vx: 0, kx: 0, vy: 0, g: false, hp: Math.ceil(d.hp * G.D.hp), s: d.s, res: d.res, face: R() < .5 ? 1 : -1,
    cd: 1 + R(), stun: 0, at: 0, ap: '', ll: -99, burn: 0, bt: 0 });
}
function eShoot(e, P, dmg, sp) {
  const a = Math.atan2((P.y - 30) - (e.y - 30 * e.s), P.x - e.x); e.at = .25; e.ap = 'shoot';
  G.B.push({ x: e.x + e.face * 20, y: e.y - 30 * e.s, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, d: dmg, o: 1, l: 2.2, col: ED[e.t].col });
}

// ---- update ----
function update(dt) {
  G.clock += dt; const P = G.P, D = G.D, f = G.fx;
  if (G.endT > 0) { G.endT -= dt; pa(dt); if (G.endT <= 0) showResults(); return; }
  if (G.phase === 'intro') { G.intro -= dt; if (G.intro <= 0) startSong(); }
  else { if (G.am && !audio.paused) G.T = audio.currentTime; else G.T += dt; if (G.T >= G.dur) { endGame('song'); return; } }
  const play = G.phase === 'play';
  for (const k in f) { f[k] -= dt; if (f[k] <= 0) delete f[k]; }
  if (G.banner && (G.banner.t -= dt) <= 0) G.banner = null;
  G.shake = Math.max(0, G.shake - dt);
  // spawns
  if (play) {
    if ((G.spawnT -= dt) <= 0) {
      if (G.E.length < D.max) spawnEnemy();
      G.spawnT = D.spawn * (.7 + R() * .6);
    }
    while (G.sched.length && G.T >= G.sched[0].t) { const s = G.sched.shift(); G.it.push({ u: s.u, x: GX0 + 40 + R() * (GX1 - GX0 - 80), y: -20, vy: 0, l: 14, ph: R() * 6 }); }
  }
  // player
  if (P.dead) { if (G.resp > 0 && (G.resp -= dt) <= 0) { Object.assign(P, mkP(), { inv: 2, sh: P.sh, hp: P.hp }); } }
  else {
    ['inv', 'sT', 'mT', 'hT', 'cS', 'cM'].forEach(k => P[k] = Math.max(0, P[k] - dt));
    const dir = (keys.l ? -1 : 0) + (keys.r ? 1 : 0) || moveDir; P.vx = P.hT > 0 ? 0 : dir * 170; if (dir && P.hT <= 0) P.face = dir;
    if (wantJump && P.g) { P.vy = f.superjump ? -560 : -400; P.g = false; } wantJump = false;
    phys(P, dt, 1);
    if (P.y > FALL) fell();
  }
  // items
  G.it = G.it.filter(it => {
    it.l -= dt; if (!it.rest) { it.vy += 600 * dt; it.y += it.vy * dt; if (it.y >= GY - 18) { it.y = GY - 18; it.rest = true; } }
    if (f.magnet && !P.dead) { const dx = P.x - it.x, dy = P.y - 24 - it.y, d = Math.hypot(dx, dy); if (d < 260 && d > 1) { it.x += dx / d * 230 * dt; it.y += dy / d * 230 * dt; it.rest = true; } }
    if (!P.dead && Math.abs(it.x - P.x) < 24 && Math.abs(it.y - (P.y - 24)) < 32) { pickup(it); return false; }
    return it.l > 0;
  });
  // enemies
  G.E = G.E.filter(e => {
    if (e.dead) return false;
    e.cd -= dt; e.at -= dt; e.stun -= dt; e.py = e.y;
    if (e.burn > 0) { e.burn -= dt; if ((e.bt -= dt) <= 0) { e.bt = .8; dmgEnemy(e, 1, 0, 0, 0); if (e.dead) return false; } }
    let vx = 0;
    if (e.stun <= 0 && e.g && !P.dead && play) {
      const dx = P.x - e.x, ad = Math.abs(dx), dir = sg(dx), sp = ED[e.t].spd * D.spd; e.face = dir;
      if (e.t === 'grunt') { vx = ad > 110 ? dir * sp : 0; if (e.cd <= 0 && ad < 280) { eShoot(e, P, 1, 230); e.cd = 2.6 * D.cd * (.8 + R() * .4); } }
      else if (e.t === 'fighter') { vx = ad > 30 ? dir * sp : 0; if (ad < 44 && Math.abs(P.y - e.y) < 40 && e.cd <= 0) { e.at = .3; e.ap = 'attack'; hurtP(1, dir, 280); e.cd = 1 * D.cd; } }
      else if (e.t === 'shooter') { vx = ad < 170 ? -dir * sp : ad > 290 ? dir * sp : 0; if (e.cd <= 0 && ad < 450) { eShoot(e, P, 1, 280); e.cd = 1.8 * D.cd * (.8 + R() * .4); } }
      else { vx = ad > 56 ? dir * sp : 0;
        if (e.cd <= 0) { if (ad < 62 && Math.abs(P.y - e.y) < 40) { e.at = .4; e.ap = 'attack'; hurtP(2, dir, 360); e.cd = 1.6 * D.cd; } else if (ad > 150 && ad < 330) { eShoot(e, P, 1, 250); e.cd = 3 * D.cd; } } }
      if ((e.x < GX0 + 8 && vx < 0) || (e.x > GX1 - 8 && vx > 0)) vx = 0;
    }
    e.vx = vx; phys(e, dt, 1);
    if (e.y > FALL) { if (G.clock - e.ll < 4) { G.st.o++; flt(Math.max(30, Math.min(770, e.x)), FALL - 90, 'KNOCKED OFF +150', '#ffd84a'); } return false; }
    return true;
  });
  // bullets
  G.B = G.B.filter(b => {
    b.x += b.vx * dt; b.y += b.vy * dt; b.l -= dt; if (b.l <= 0 || b.x < -20 || b.x > W + 20 || b.y < -40 || b.y > H + 20) return false;
    if (b.o === 0) { for (const e of G.E) if (!e.dead && Math.abs(b.x - e.x) < 14 * e.s + 4 && b.y > e.y - 54 * e.s && b.y < e.y) { dmgEnemy(e, b.d, sg(b.vx), 90, 60, b.burn); return false; } }
    else if (!P.dead && Math.abs(b.x - P.x) < 13 && b.y > P.y - 52 && b.y < P.y) { hurtP(b.d, sg(b.vx), 140); burst(b.x, b.y, b.col, 5, 100, .2); return false; }
    return true;
  });
  pa(dt);
  G.ring = G.ring.filter(r => { r.l -= dt; r.r += 420 * dt; return r.l > 0; });
}
function pa(dt) {
  G.pa = G.pa.filter(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; return (p.l -= dt) > 0; });
  G.tx = G.tx.filter(t => { t.y -= 30 * dt; return (t.l -= dt) > 0; });
}
function phys(o, dt) {
  o.py = o.y; if (!o.g) o.vy += 900 * dt;
  o.x += (o.vx + o.kx) * dt; o.y += o.vy * dt; o.kx *= Math.exp(-(o.g ? 3.5 : .8) * dt); if (Math.abs(o.kx) < 4) o.kx = 0;
  if (o.vy >= 0 && o.py <= GY && o.y >= GY && o.x > GX0 - 4 && o.x < GX1 + 4) { o.y = GY; o.vy = 0; o.g = true; }
  if (o.g && (o.x < GX0 - 4 || o.x > GX1 + 4)) o.g = false;
}

// ---- input ----
const keys = {}; let moveDir = 0, wantJump = false, mover = null, pend = null; const ptrs = {};
function lp(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
cv.addEventListener('pointerdown', e => { e.preventDefault(); const [x, y] = lp(e); ptrs[e.pointerId] = { sx: e.clientX, sy: e.clientY, st: performance.now(), ax: e.clientX, drag: false, jumped: false }; try { cv.setPointerCapture(e.pointerId); } catch (_) { } });
cv.addEventListener('pointermove', e => {
  const p = ptrs[e.pointerId]; if (!p) return; e.preventDefault();
  const dx = e.clientX - p.sx, dy = e.clientY - p.sy, sc = cv.getBoundingClientRect().width / W;
  if (!p.jumped && dy < -45 * sc && Math.abs(dy) > Math.abs(dx) * 1.2) { p.jumped = true; wantJump = true; return; }
  if (!p.jumped && (p.drag || Math.abs(dx) > 14 * sc) && (mover === null || mover === e.pointerId)) {
    p.drag = true; mover = e.pointerId; const mx = e.clientX - p.ax; if (Math.abs(mx) > 55 * sc) p.ax = e.clientX - sg(mx) * 55 * sc;
    const v = (e.clientX - p.ax) / (40 * sc); moveDir = Math.abs(v) < .2 ? 0 : Math.max(-1, Math.min(1, v));
  }
});
const up = e => {
  const p = ptrs[e.pointerId]; if (!p) return; delete ptrs[e.pointerId];
  if (mover === e.pointerId) { mover = null; moveDir = 0; }
  const sc = cv.getBoundingClientRect().width / W;
  if (e.type === 'pointerup' && !p.drag && !p.jumped && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 14 * sc && performance.now() - p.st < 320 && S === 'play') onTap.apply(null, lp(e));
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
function onTap(x, y) {
  const n = performance.now();
  if (pend && n - pend.t < 300) { clearTimeout(pend.id); pend = null; melee(); return; }
  pend = { t: n, id: setTimeout(() => { pend = null; if (G && !G.over) shootAt(x, y); }, 260) };
}
['touchmove', 'gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
document.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  const k = e.key; if (k === 'ArrowLeft' || k === 'a') keys.l = 1; if (k === 'ArrowRight' || k === 'd') keys.r = 1;
  if (k === 'ArrowUp' || k === 'w' || k === ' ') wantJump = true; if (!G || S !== 'play') return;
  if (k === 'k') melee(); if (k === 'j') { let n = null, bd = 1e9; G.E.forEach(en => { const d = Math.abs(en.x - G.P.x); if (d < bd) { bd = d; n = en; } }); if (n) shootAt(n.x, n.y - 28); else shootAt(G.P.x + G.P.face * 200, G.P.y - 30); } });
addEventListener('keyup', e => { const k = e.key; if (k === 'ArrowLeft' || k === 'a') keys.l = 0; if (k === 'ArrowRight' || k === 'd') keys.r = 0; });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S === 'play' && G && G.am && !G.over && G.phase === 'play') audio.play().catch(() => { }); });

// ---- drawing ----
function txt(s, x, y, sz, col, al) { ctx.font = 'bold ' + sz + 'px "Courier New",monospace'; ctx.textAlign = al || 'left'; ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.strokeText(s, x, y); ctx.fillStyle = col || '#fff'; ctx.fillText(s, x, y); }
function stick(k, pose, col) {
  const t = G.clock, run = pose === 'run', gun = k === 'player' || k === 'grunt' || k === 'shooter' || pose === 'shoot';
  if (pose === 'hurt') ctx.rotate(-.3); if (pose === 'fall') ctx.rotate(t * 10);
  const lx = run ? Math.sin(t * 16) * 9 : 0, air = pose === 'jump' || pose === 'fall';
  const path = () => {
    ctx.beginPath(); ctx.arc(0, -44, 6, 0, 6.3); ctx.moveTo(0, -38); ctx.lineTo(0, -18);
    if (air) { ctx.moveTo(0, -18); ctx.lineTo(-7, -7); ctx.moveTo(0, -18); ctx.lineTo(8, -10); } else { ctx.moveTo(0, -18); ctx.lineTo(-4 - lx, 0); ctx.moveTo(0, -18); ctx.lineTo(4 + lx, 0); }
    ctx.moveTo(0, -34);
    if (pose === 'shoot') ctx.lineTo(22, -34); else if (pose === 'attack' || pose === 'melee') ctx.lineTo(26, -30); else if (pose === 'hurt') ctx.lineTo(-12, -28); else ctx.lineTo(12, -30);
    ctx.moveTo(0, -34); ctx.lineTo(-10, -26 + (run ? lx / 3 : 0));
  };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  [['#fff', 6], ['#000', 3]].forEach(([c, w]) => { ctx.strokeStyle = c; ctx.lineWidth = w; path(); ctx.stroke(); });
  ctx.fillStyle = col; ctx.fillRect(-6, -42, 12, 3);
  if (gun && pose !== 'hurt') { const gx = pose === 'shoot' ? 22 : 12, gy = pose === 'shoot' ? -34 : -30; ctx.fillStyle = '#000'; ctx.fillRect(gx - 1, gy - 3, 11, 5); ctx.fillStyle = col; ctx.fillRect(gx + 2, gy - 2, 4, 2); }
  if (k === 'heavy') { ctx.fillStyle = col; ctx.fillRect(-4, -36, 8, 14); }
}
function spr(k, pose, x, y, f, s, col) {
  ctx.save(); ctx.translate(x, y); ctx.scale(f * s, s);
  const im = IMG[k + '_' + pose] || (pose === 'fall' ? IMG[k + '_hurt'] : null);
  if (im) ctx.drawImage(im, -32, -64, 64, 64); else stick(k, pose, col);
  ctx.restore();
}
function cover(im) { const sc = Math.max(W / im.width, H / im.height); ctx.drawImage(im, (W - im.width * sc) / 2, (H - im.height * sc) / 2, im.width * sc, im.height * sc); }
function drawScene() {
  ctx.fillStyle = '#f4f1ea'; ctx.fillRect(0, 0, W, H);
  stars.forEach(([x, y, z, d]) => { ctx.fillStyle = d ? '#8f8a7c' : '#b8b3a5'; ctx.fillRect(x, y, z, z);
    if (z === 3) { ctx.fillRect(x - 2, y + 1, 7, 1); ctx.fillRect(x + 1, y - 2, 1, 7); } });
  if (IMG.island) { const bx = IMG.isBox || [0, 0, IMG.island.width, IMG.island.height]; let dw = GX1 - GX0 + 60, dh = dw * bx[3] / bx[2];
    if (dh > H - GY - 4) { dh = H - GY - 4; dw = dh * bx[2] / bx[3]; }
    ctx.drawImage(IMG.island, bx[0], bx[1], bx[2], bx[3], (GX0 + GX1) / 2 - dw / 2, GY, dw, dh); }
  else {
    ctx.fillStyle = '#5a3d2b'; ctx.beginPath(); ctx.moveTo(GX0 - 20, GY); ctx.lineTo(GX1 + 20, GY); ctx.lineTo(GX1 - 30, GY + 60); ctx.lineTo(GX1 - 110, GY + 100);
    ctx.lineTo(520, GY + 150); ctx.lineTo(400, GY + 175); ctx.lineTo(300, GY + 140); ctx.lineTo(GX0 + 90, GY + 95); ctx.lineTo(GX0 + 20, GY + 50); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a5a3b'; ctx.fillRect(GX0 - 20, GY, GX1 - GX0 + 40, 8);
  }
}
function draw() {
  ctx.save(); ctx.clearRect(0, 0, W, H);
  if (G && G.shake > 0) ctx.translate((R() - .5) * 8, (R() - .5) * 8);
  if (!G) { ctx.restore(); return; }
  drawScene();
  const P = G.P, t = G.clock;
  G.it.forEach(it => { const y = it.y + Math.sin(t * 4 + it.ph) * 3; if (it.l < 3 && ((t * 8) | 0) % 2) return; const im = IMG['upgrade_' + it.u.id];
    if (im) ctx.drawImage(im, it.x - 16, y - 16, 32, 32); else { ctx.fillStyle = '#fff'; ctx.fillRect(it.x - 15, y - 15, 30, 30); ctx.fillStyle = it.u.col; ctx.fillRect(it.x - 12, y - 12, 24, 24); txt(it.u.l, it.x, y + 6, 18, '#000', 'center'); } });
  G.E.forEach(e => {
    let pose = e.stun > 0 ? 'hurt' : !e.g ? 'fall' : e.at > 0 ? e.ap : Math.abs(e.vx) > 1 ? 'run' : 'idle';
    spr(e.t, pose, e.x, e.y + (pose === 'run' ? -Math.abs(Math.sin(t * 14)) * 2 : 0), e.face, e.s, ED[e.t].col);
    if (e.burn > 0) { ctx.fillStyle = '#ff5a00'; ctx.fillRect(e.x - 3, e.y - 62 * e.s - ((t * 30) % 8), 6, 6); } });
  if (!P.dead && (P.inv <= 0 || ((t * 20) | 0) % 2)) {
    const pose = P.hT > 0 ? 'hurt' : P.mT > 0 ? 'melee' : P.sT > 0 ? 'shoot' : !P.g ? 'jump' : Math.abs(P.vx) > 1 ? 'run' : 'idle';
    spr('player', pose, P.x, P.y + (pose === 'run' ? -Math.abs(Math.sin(t * 14)) * 2 : 0), P.face, 1, '#e33');
    if (P.sh) { ctx.strokeStyle = '#33c2ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(P.x, P.y - 28, 30, 0, 6.3); ctx.stroke(); } }
  G.B.forEach(b => {
    const im = b.o ? IMG.bullet_enemy : (b.burn && IMG.bullet_burning) || (b.d > 1 && IMG.bullet_power) || IMG.bullet_player;
    if (im) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx)); ctx.drawImage(im, -im.width / 2, -im.height / 2); ctx.restore(); }
    else { ctx.fillStyle = b.col; ctx.fillRect(b.x - 4, b.y - 2, 8, 4); } });
  G.pa.forEach(p => { ctx.globalAlpha = Math.max(0, p.l / p.m); ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, p.s, p.s); }); ctx.globalAlpha = 1;
  G.ring.forEach(r => { ctx.strokeStyle = 'rgba(255,230,0,' + r.l * 2 + ')'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 6.3); ctx.stroke(); });
  G.tx.forEach(x => { ctx.globalAlpha = Math.min(1, x.l * 2); txt(x.s, x.x, x.y, 14, x.col, 'center'); }); ctx.globalAlpha = 1;
  ctx.restore();
  if (S !== 'play' && S !== 'results') return;
  // HUD
  for (let i = 0; i < 4; i++) { // 4 health hearts, each worth a quarter of a life's health
    const hx = 10 + i * 27, fr = Math.max(0, Math.min(1, (P.hp - i * HPMAX / 4) / (HPMAX / 4)));
    txt('♥', hx, 28, 26, '#555');
    if (fr > 0) { ctx.save(); ctx.beginPath(); ctx.rect(hx - 2, 0, 28 * fr + 2, 60); ctx.clip(); ctx.fillStyle = '#f33'; ctx.fillText('♥', hx, 28); ctx.restore(); } }
  ctx.fillStyle = '#000'; ctx.fillRect(250, 8, 300, 8); ctx.fillStyle = '#ffd84a'; ctx.fillRect(251, 9, 298 * Math.min(1, G.T / G.dur), 6);
  txt(String(score()), W - 12, 28, 26, '#fff', 'right');
  let ix = 10; const ic = (u, tm) => { ctx.fillStyle = u.col; ctx.fillRect(ix, H - 34, 24, 24); txt(u.l, ix + 12, H - 16, 16, '#000', 'center'); if (tm) txt(Math.ceil(tm), ix + 12, H - 38, 12, '#fff', 'center'); ix += 30; };
  UP.forEach(u => { if (G.fx[u.id]) ic(u, G.fx[u.id]); }); if (P.sh) ic(UP[2]);
  if (G.banner) txt(G.banner.s, W / 2, 80, 28, G.banner.col, 'center');
  if (G.phase === 'intro') { txt('GET IN THE GAME', W / 2, 150, 44, '#fff', 'center'); if (CONFIG.artist) txt(CONFIG.artist, W / 2, 185, 24, '#ffd84a', 'center'); txt(Math.ceil(G.intro), W / 2, 240, 44, '#ffd84a', 'center'); }
  else if (G.T < 1.2) txt('GO!', W / 2, 150, 54, '#ffd84a', 'center');
}
let last = 0;
function loop(ts) { const dt = Math.min(.033, (ts - last) / 1000 || 0); last = ts; if (G && S === 'play') update(dt); else if (G) { G.clock += dt; } draw(); requestAnimationFrame(loop); }

// ---- UI wiring ----
function setDiff(d) { diff = d; $('bEasy').classList.toggle('sel', d === 'easy'); $('bHard').classList.toggle('sel', d === 'hard'); }
$('bEasy').onclick = () => setDiff('easy'); $('bHard').onclick = () => setDiff('hard');
$('bStart').onclick = startRun; $('bReplay').onclick = startRun;
$('bMenu').onclick = () => { S = 'title'; newGame(); $('results').classList.add('hidden'); $('title').classList.remove('hidden'); showHi(); };
$('artist').textContent = CONFIG.artist;
newGame(); G.phase = 'idle'; showHi(); requestAnimationFrame(loop);
