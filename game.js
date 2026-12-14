'use strict';
// Blast Grid — an original arena bomb game. Plain JS + Canvas, no dependencies.
(() => {
  // ---------------------------------------------------------------- constants
  const W = 15, H = 11, T = 48;
  const EMPTY = 0, WALL = 1, CRATE = 2, BURN = 3;
  const INF = 1e9;
  const FUSE = 2.5, FLAME_T = 0.55, BURN_T = 0.55, ROUND_T = 120, DISEASE_T = 12;
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const PAL = [
    { body: '#3ec7ff', dark: '#16658c', light: '#c4efff', name: 'Volt', color: 'Blue' },
    { body: '#ff4f9a', dark: '#962356', light: '#ffc9e0', name: 'Rosa', color: 'Pink' },
    { body: '#86e04a', dark: '#41801c', light: '#dcf8c8', name: 'Moss', color: 'Green' },
    { body: '#ffa53a', dark: '#a0580c', light: '#ffe3bf', name: 'Ember', color: 'Orange' },
  ];
  const SPAWNS = [[1, 1], [W - 2, H - 2], [W - 2, 1], [1, H - 2]];
  const ITEM_WEIGHTS = { bomb: 30, fire: 30, speed: 16, kick: 9, maxfire: 4, skull: 8 };
  const ITEM_BG = { bomb: '#2f6fe0', fire: '#e0502a', speed: '#18a874', kick: '#8b52ff', maxfire: '#f0a01a', skull: '#444b55' };
  const DISEASES = ['slow', 'turbo', 'reverse', 'autodrop', 'weak'];
  const DISEASE_TXT = { slow: 'SLUGGISH', turbo: 'OVERDRIVE', reverse: 'REVERSED', autodrop: 'LEAKY', weak: 'FIZZLE' };
  const BIND = {
    p1: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', bomb: ['Space', 'KeyE'] },
    p2: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', bomb: ['Enter', 'NumpadEnter', 'ShiftRight', 'Numpad0'] },
  };
  const GAME_KEYS = new Set(Object.values(BIND).flatMap(b => [b.up, b.down, b.left, b.right, ...b.bomb]));
  const BOT_LEVEL = {
    easy: { think: 0.32, bombP: 0.45, err: 0.25 },
    normal: { think: 0.16, bombP: 0.85, err: 0.08 },
    hard: { think: 0.07, bombP: 1, err: 0 },
  };

  const I = (x, y) => y * W + x;
  const X = i => i % W, Y = i => (i / W) | 0;
  const rand = (a, b) => a + Math.random() * (b - a);
  const $ = id => document.getElementById(id);

  // ---------------------------------------------------------------- canvas
  const cv = $('c'), ctx = cv.getContext('2d');
  cv.width = W * T; cv.height = H * T;

  // ---------------------------------------------------------------- state
  const grid = new Uint8Array(W * H);
  let hidden = {}, items = {}, flames = {}, burning = {}, bombs = [], players = [], particles = [];
  let phase = 'menu', paused = false, timeLeft = ROUND_T, sd = null, introT = 0, endT = 0, resultT = 0;
  let shake = 0, clock = 0, banner = null, hudT = 0;
  const cfg = { slots: ['p1', 'bot', 'bot', 'bot'], faces: [-1, -1, -1, -1], wins: 3, level: 'normal' };
  let match = null;

  // ---------------------------------------------------------------- colleague avatars
  // Characters are pixel-art sprites generated from traits by avatars.js (AvatarKit).
  const AK = (typeof window !== 'undefined' && window.AvatarKit) || null;
  const COLLEAGUES = (typeof window !== 'undefined' && window.COLLEAGUES) || [];
  // Select-screen portraits: bigger, more detailed waist-up versions of the same characters
  // (portraits.js / PortraitKit), with a standard pose and a pose for when they are selected.
  const PK = (typeof window !== 'undefined' && window.PortraitKit) || null;
  const canDraw = typeof document !== 'undefined' && !!document.createElement('canvas').getContext;
  const avatars = COLLEAGUES.map(c => ({
    name: c.name,
    sprite: AK && canDraw ? safeBuild(() => AK.build(c), c) : null,
    portrait: PK && canDraw ? safeBuild(() => PK.build(c), c) : null,
  }));
  function safeBuild(fn, c) { try { return fn(); } catch (e) { console.warn('Avatar failed for', c.name, e); return null; } }
  // Draw a portrait frame (whole, or only the face square for grid icons) into a canvas.
  function paintPortrait(canvas, portrait, frame, faceOnly) {
    const img = frame || portrait.idle, g = canvas.getContext('2d');
    if (faceOnly) {
      const [fx, fy, fs] = portrait.face;
      canvas.width = canvas.height = fs;
      g.clearRect(0, 0, fs, fs); g.drawImage(img, fx, fy, fs, fs, 0, 0, fs, fs);
    } else {
      canvas.width = img.width; canvas.height = img.height;
      g.clearRect(0, 0, img.width, img.height); g.drawImage(img, 0, 0);
    }
  }
  const SPR_W = AK ? AK.W : 18, SPR_H = AK ? AK.H : 24;
  const spriteOf = slot => { const a = avatars[cfg.faces[slot]]; return a && a.sprite ? a.sprite : null; };
  const nameOfSlot = slot => (avatars[cfg.faces[slot]] || PAL[slot]).name;
  // Paint a slot's character into a small canvas (menu, HUD, result screen).
  function paintFace(canvas, slot, img) { paintSprite(canvas, spriteOf(slot), img, PAL[slot]); }
  function paintSprite(canvas, spr, img, pal) {
    const g = canvas.getContext('2d');
    canvas.width = SPR_W; canvas.height = SPR_H;
    g.clearRect(0, 0, SPR_W, SPR_H);
    if (spr) g.drawImage(img || spr.down[0], 0, 0);
    else if (pal) { // robot fallback
      g.fillStyle = pal.dark; g.beginPath(); g.arc(SPR_W / 2, SPR_H / 2 + 2, 7, 0, 7); g.fill();
      g.fillStyle = pal.body; g.beginPath(); g.arc(SPR_W / 2, SPR_H / 2 + 2, 6, 0, 7); g.fill();
      g.fillStyle = '#0f1d27'; g.fillRect(SPR_W / 2 - 4, SPR_H / 2, 8, 3);
    }
  }
  // Small animated canvases outside the arena: select-screen previews walk, picks and the winner cheer.
  // Entry: { canvas, slot | avatar, kind: 'walk' | 'cheer' | 'shuffle', active?: () => bool (static first frame when false) }
  // 'shuffle' flicks through every character (shown as a silhouette for Random picks).
  let uiAnims = [], uiAnimT = 0, uiFrame = 0;
  function tickUiAnims(dt) {
    uiAnimT -= dt;
    if (uiAnimT > 0) return;
    uiAnimT = 0.16; uiFrame++;
    uiAnims = uiAnims.filter(a => a.canvas.isConnected || a.canvas.id);
    for (const a of uiAnims) {
      if (!a.canvas.isConnected) continue;
      if (a.kind === 'shuffle') {
        const pool = avatars.filter(v => a.portraits ? v.portrait : v.sprite);
        const v = pool[(uiFrame + (a.seed || 0)) % pool.length];
        if (v) a.portraits ? paintPortrait(a.canvas, v.portrait) : paintSprite(a.canvas, v.sprite);
        continue;
      }
      if (a.kind === 'pidle' || a.kind === 'pwin') {             // portraits: blink now and then / victory loop
        const p = avatars[a.avatar].portrait;
        const f = a.kind === 'pwin' ? p.win[(uiFrame >> 1) % 2] : (uiFrame + a.avatar * 3) % 22 === 0 ? p.blink : p.idle;
        paintPortrait(a.canvas, p, f);
        continue;
      }
      const spr = a.avatar != null ? (avatars[a.avatar] || {}).sprite : spriteOf(a.slot);
      if (!spr) continue;
      const on = !a.active || a.active();
      paintSprite(a.canvas, spr, !on ? spr.down[0] : a.kind === 'cheer' ? spr.cheer[(uiFrame >> 1) % 2] : spr.down[uiFrame % 4]);
    }
  }

  // ---------------------------------------------------------------- audio
  let ac = null, master = null, noiseBuf = null, muted = false, lastBoom = 0;
  function ensureAudio() {
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ac = new AC();
        master = ac.createGain(); master.gain.value = 0.35; master.connect(ac.destination);
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { ac = null; }
  }
  function tone(freq, dur, type = 'square', vol = 0.2, slide = 0, delay = 0) {
    if (!ac || muted) return;
    const t0 = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(dur, vol, freq) {
    if (!ac || muted) return;
    const t0 = ac.currentTime;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = 'lowpass';
    f.frequency.setValueAtTime(freq, t0); f.frequency.exponentialRampToValueAtTime(60, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t0); s.stop(t0 + dur + 0.05);
  }
  const sfx = {
    place: () => tone(260, 0.08, 'square', 0.1, 0.5),
    boom: () => {
      const now = performance.now(); if (now - lastBoom < 45) return; lastBoom = now;
      noise(0.7, 0.55, 2200); tone(110, 0.45, 'sine', 0.45, 0.3);
    },
    pickup: () => { tone(660, 0.07, 'square', 0.1); tone(990, 0.1, 'square', 0.1, 0, 0.06); },
    skull: () => tone(200, 0.45, 'sawtooth', 0.14, 0.4),
    die: () => { tone(520, 0.7, 'sawtooth', 0.16, 0.12); noise(0.3, 0.2, 900); },
    kick: () => tone(150, 0.07, 'triangle', 0.3, 0.6),
    thud: () => noise(0.18, 0.3, 500),
    go: () => { tone(440, 0.1, 'square', 0.1); tone(880, 0.2, 'square', 0.12, 0, 0.1); },
    tick: () => tone(520, 0.04, 'square', 0.06),
    deny: () => tone(120, 0.15, 'square', 0.12, 0.7),
    lock: () => { tone(523, 0.08, 'square', 0.1); tone(784, 0.14, 'square', 0.1, 0, 0.07); },
    hurry: () => [0, 0.18, 0.36].forEach(d => tone(880, 0.12, 'square', 0.12, 0, d)),
    win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, 'square', 0.1, 0, i * 0.12)),
  };

  // ---------------------------------------------------------------- input
  const held = new Set(), pressed = new Set(), keyTime = {};
  let keyTick = 0;
  addEventListener('keydown', e => {
    ensureAudio();
    if (GAME_KEYS.has(e.code) && phase !== 'menu') e.preventDefault();
    if (!held.has(e.code)) { held.add(e.code); keyTime[e.code] = ++keyTick; pressed.add(e.code); }
    if (phase === 'select') { if (e.code === 'Escape') backToMenu(); else selectKey(e.code); return; }
    if (e.code === 'Escape' && (phase === 'play' || phase === 'intro' || phase === 'ending')) togglePause();
    if (e.code === 'KeyM') muted = !muted;
    if ((e.code === 'Space' || e.code === 'Enter') && phase === 'result' && resultT > 0.8) { e.preventDefault(); continueFromResult(); }
  });
  addEventListener('keyup', e => held.delete(e.code));
  addEventListener('blur', () => { held.clear(); if (phase === 'play') togglePause(true); });

  function humanDir(b) {
    let best = null, bt = -1;
    for (const d of ['up', 'down', 'left', 'right']) {
      const c = b[d];
      if (held.has(c) && keyTime[c] > bt) { bt = keyTime[c]; best = d; }
    }
    return best;
  }

  // ---------------------------------------------------------------- helpers
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const tileOf = p => I(Math.floor(p.x), Math.floor(p.y));
  function bombAt(x, y) {
    for (const b of bombs) if (b.x === x && b.y === y) return b;
    return null;
  }
  function blocked(x, y, p) {
    if (!inside(x, y)) return true;
    if (grid[I(x, y)] !== EMPTY) return true;
    const b = bombAt(x, y);
    return !!(b && !b.pass.has(p));
  }
  const speedOf = p => p.disease === 'slow' ? 2 : p.disease === 'turbo' ? 9 : p.speed;
  const rangeOf = p => p.disease === 'weak' ? 1 : p.range;
  function pickItem() {
    let total = 0; for (const k in ITEM_WEIGHTS) total += ITEM_WEIGHTS[k];
    let r = Math.random() * total;
    for (const k in ITEM_WEIGHTS) { r -= ITEM_WEIGHTS[k]; if (r <= 0) return k; }
    return 'bomb';
  }

  // ---------------------------------------------------------------- round setup
  function makePlayer(slot, kind) {
    const [sx, sy] = SPAWNS[slot];
    return {
      slot, kind, pal: PAL[slot], name: nameOfSlot(slot), x: sx + 0.5, y: sy + 0.5, alive: true, deathT: 0,
      speed: 3.6, maxBombs: 1, range: 2, kick: false, active: 0,
      dir: 'down', anim: 0, moving: false, disease: null, diseaseT: 0, flash: 0,
      ai: kind === 'bot' ? { t: Math.random() * 0.2, path: [], wantBomb: false, goal: -1 } : null,
    };
  }

  function buildArena() {
    hidden = {}; items = {}; flames = {}; burning = {}; bombs = []; particles = [];
    const safe = new Set();
    for (const [sx, sy] of SPAWNS) {
      safe.add(I(sx, sy));
      for (const [dx, dy] of D4) safe.add(I(sx + dx, sy + dy));
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y);
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || (x % 2 === 0 && y % 2 === 0)) grid[i] = WALL;
      else if (!safe.has(i) && Math.random() < 0.78) {
        grid[i] = CRATE;
        if (Math.random() < 0.42) hidden[i] = pickItem();
      } else grid[i] = EMPTY;
    }
  }

  function spiralOrder() {
    const out = [];
    let x0 = 1, y0 = 1, x1 = W - 2, y1 = H - 2;
    while (x0 <= x1 && y0 <= y1) {
      for (let x = x0; x <= x1; x++) out.push(I(x, y0));
      for (let y = y0 + 1; y <= y1; y++) out.push(I(x1, y));
      if (y1 > y0) for (let x = x1 - 1; x >= x0; x--) out.push(I(x, y1));
      if (x1 > x0) for (let y = y1 - 1; y > y0; y--) out.push(I(x0, y));
      x0++; y0++; x1--; y1--;
    }
    return out;
  }

  function startMatch() {
    match = { scores: [0, 0, 0, 0], round: 0 };
    startRound();
  }
  function startRound() {
    match.round++;
    buildArena();
    players = cfg.slots.map((k, i) => k === 'off' ? null : makePlayer(i, k)).filter(Boolean);
    timeLeft = ROUND_T; sd = { on: false, i: 0, t: 0, order: spiralOrder() };
    phase = 'intro'; introT = 1.6; paused = false; shake = 0;
    banner = { text: 'ROUND ' + match.round, t: 0, dur: 1.6 };
    showOverlay(null);
    buildHud();
  }

  // ---------------------------------------------------------------- movement
  function tryMove(p, dx, dy, dist) {
    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    const horiz = dx !== 0, s = horiz ? dx : dy;
    let a = horiz ? p.x : p.y, q = horiz ? p.y : p.x;
    const ca = (horiz ? cx : cy) + 0.5, cp = (horiz ? cy : cx) + 0.5;
    const off = q - cp;
    const nX = cx + dx, nY = cy + dy;
    const commit = () => { if (horiz) { p.x = a; p.y = q; } else { p.y = a; p.x = q; } };

    if (!blocked(nX, nY, p)) {
      // Lane open: centre on the perpendicular axis first, then advance.
      if (Math.abs(off) > 1e-4) { const m = Math.min(dist, Math.abs(off)); q -= Math.sign(off) * m; dist -= m; }
      a += s * dist; commit(); return true;
    }
    let moved = false;
    const ahead = (a - ca) * s;
    if (ahead < -1e-4) { const m = Math.min(dist, -ahead); a += s * m; dist -= m; moved = true; }
    // Kick a bomb that blocks the way.
    if (p.kick && Math.abs(a - ca) < 0.02 && Math.abs(off) < 0.25) {
      const b = bombAt(nX, nY);
      if (b && !b.moving) { b.moving = true; b.dx = dx; b.dy = dy; b.prog = 0; sfx.kick(); }
    }
    // Corner assist: slide around a wall edge if mostly in the neighbouring lane.
    if (dist > 1e-5 && Math.abs(off) > 0.2) {
      const sg = Math.sign(off);
      const diagX = horiz ? nX : cx + sg, diagY = horiz ? cy + sg : nY;
      const sideX = horiz ? cx : cx + sg, sideY = horiz ? cy + sg : cy;
      if (!blocked(diagX, diagY, p) && !blocked(sideX, sideY, p)) { q += sg * dist; dist = 0; moved = true; }
    }
    if (dist > 1e-5 && Math.abs(off) > 1e-4 && !moved) {
      const m = Math.min(dist, Math.abs(off)); q -= Math.sign(off) * m; moved = true;
    }
    commit();
    return moved;
  }

  // ---------------------------------------------------------------- bombs & flames
  function placeBomb(p) {
    if (!p.alive || p.active >= p.maxBombs) return false;
    const x = Math.floor(p.x), y = Math.floor(p.y), i = I(x, y);
    if (grid[i] !== EMPTY || bombAt(x, y) || flames[i]) return false;
    const pass = new Set(players.filter(o => o.alive && tileOf(o) === i));
    bombs.push({ x, y, timer: FUSE, age: 0, range: rangeOf(p), owner: p, pass, moving: false, dx: 0, dy: 0, prog: 0 });
    p.active++;
    sfx.place();
    return true;
  }

  function setFlame(x, y, mask) {
    const i = I(x, y), f = flames[i];
    if (f) { f.t = FLAME_T; f.m |= mask; } else flames[i] = { t: FLAME_T, m: mask };
  }

  function explode(b) {
    const k = bombs.indexOf(b);
    if (k < 0) return;
    bombs.splice(k, 1);
    b.owner.active = Math.max(0, b.owner.active - 1);
    setFlame(b.x, b.y, 3);
    shake = Math.min(shake + 5, 12);
    sfx.boom();
    for (const [dx, dy] of D4) {
      for (let s = 1; s <= b.range; s++) {
        const x = b.x + dx * s, y = b.y + dy * s, i = I(x, y);
        const g = grid[i];
        if (g === WALL || g === BURN) break;
        if (g === CRATE) { grid[i] = BURN; burning[i] = BURN_T; debris(x, y, '#c08040', 10); break; }
        setFlame(x, y, dx ? 1 : 2);
        const ob = bombAt(x, y);
        if (ob) { ob.timer = 0; break; }
        if (items[i]) { delete items[i]; debris(x, y, '#ffffff', 6); break; }
      }
    }
  }

  function dropBlock(i) {
    if (grid[i] === WALL) return;
    grid[i] = WALL;
    delete items[i]; delete hidden[i]; delete burning[i]; delete flames[i];
    for (const b of bombs.slice()) if (I(b.x, b.y) === i) { bombs.splice(bombs.indexOf(b), 1); b.owner.active = Math.max(0, b.owner.active - 1); }
    for (const p of players) if (p.alive && tileOf(p) === i) kill(p);
    shake = Math.min(shake + 2, 12);
    sfx.thud();
    debris(X(i), Y(i), '#7d8e9d', 6);
  }

  function kill(p) {
    if (!p.alive) return;
    p.alive = false; p.deathT = 0;
    sfx.die();
    debris(p.x - 0.5, p.y - 0.5, p.pal.body, 18);
  }

  function debris(x, y, color, n) {
    for (let k = 0; k < n; k++) {
      particles.push({
        x: (x + 0.5) * T, y: (y + 0.5) * T, vx: rand(-160, 160), vy: rand(-220, 60),
        life: rand(0.4, 0.9), max: 0.9, size: rand(2, 5), color,
      });
    }
  }

  // ---------------------------------------------------------------- AI
  function blastTiles(x, y, r) {
    const out = [I(x, y)];
    for (const [dx, dy] of D4) {
      for (let s = 1; s <= r; s++) {
        const nx = x + dx * s, ny = y + dy * s, i = I(nx, ny);
        if (grid[i] === WALL) break;
        out.push(i);
        if (grid[i] !== EMPTY || bombAt(nx, ny) || items[i]) break;
      }
    }
    return out;
  }

  function dangerMap(extra) {
    const d = new Float32Array(W * H).fill(INF);
    for (const k in flames) d[k] = 0;
    const list = bombs.map(b => ({ x: b.x, y: b.y, r: b.range, t: b.timer }));
    if (extra) list.push(extra);
    const at = new Map(list.map(b => [I(b.x, b.y), b]));
    const blasts = list.map(b => blastTiles(b.x, b.y, b.r));
    let changed = true, it = 0;
    while (changed && it++ < 8) {
      changed = false;
      list.forEach((b, k) => {
        for (const i of blasts[k]) { const o = at.get(i); if (o && o.t > b.t) { o.t = b.t; changed = true; } }
      });
    }
    list.forEach((b, k) => { for (const i of blasts[k]) if (b.t < d[i]) d[i] = b.t; });
    return d;
  }

  function bfs(start, ok) {
    const dist = new Int16Array(W * H).fill(-1), parent = new Int16Array(W * H).fill(-1);
    const bombSet = new Set(bombs.map(b => I(b.x, b.y)));
    const q = [start]; dist[start] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      for (const [dx, dy] of D4) {
        const n = c + dx + dy * W;
        if (dist[n] !== -1 || grid[n] !== EMPTY || bombSet.has(n)) continue;
        if (!ok(n, dist[c] + 1)) continue;
        dist[n] = dist[c] + 1; parent[n] = c; q.push(n);
      }
    }
    return { dist, parent, order: q };
  }
  function pathTo(r, goal) {
    const path = [];
    for (let c = goal; c !== -1 && r.dist[c] > 0; c = r.parent[c]) path.push(c);
    return path.reverse();
  }

  function bombValue(p, i) {
    const tiles = blastTiles(X(i), Y(i), rangeOf(p));
    let v = 0;
    for (const t of tiles) {
      if (grid[t] === CRATE) v += 3;
      for (const o of players) if (o !== p && o.alive && tileOf(o) === t) v += 9;
    }
    return v;
  }

  function canEscape(p, here) {
    const sp = speedOf(p);
    const dm = dangerMap({ x: X(here), y: Y(here), r: rangeOf(p), t: FUSE });
    const r = bfs(here, (n, steps) => !flames[n] && (dm[n] >= INF || dm[n] > steps / sp + 0.4));
    return r.order.some(n => dm[n] >= INF && r.dist[n] <= sp * 2);
  }

  function plan(p, here) {
    const ai = p.ai, lvl = BOT_LEVEL[cfg.level], sp = speedOf(p);
    const dm = dangerMap(null);

    if (dm[here] < INF) { // In a blast zone: run.
      ai.wantBomb = false;
      const r = bfs(here, (n, steps) => !flames[n] && (dm[n] >= INF || dm[n] > steps / sp + 0.3));
      let best = -1, bd = INF;
      for (const n of r.order) if (dm[n] >= INF && r.dist[n] < bd) { bd = r.dist[n]; best = n; }
      if (best < 0) { // no fully safe tile: head for the one that blows last
        let late = -1;
        for (const n of r.order) if (dm[n] > late) { late = dm[n]; best = n; }
      }
      ai.path = best >= 0 ? pathTo(r, best) : [];
      ai.goal = best;
      return;
    }

    const centred = Math.abs(p.x - X(here) - 0.5) < 0.2 && Math.abs(p.y - Y(here) - 0.5) < 0.2;
    if (p.active < p.maxBombs && centred && Math.random() < lvl.bombP && bombValue(p, here) > 0 && canEscape(p, here)) {
      ai.wantBomb = true; ai.path = []; return;
    }

    const r = bfs(here, n => dm[n] >= INF && !flames[n]);
    const enemies = players.filter(o => o !== p && o.alive);
    let best = -1, bs = 0;
    for (const n of r.order) {
      if (n === here) continue;
      let s = 0;
      if (items[n]) s += items[n] === 'skull' ? -6 : 14;
      if (p.active < p.maxBombs) s += bombValue(p, n);
      let near = INF;
      for (const o of enemies) near = Math.min(near, Math.abs(X(n) - o.x + 0.5) + Math.abs(Y(n) - o.y + 0.5));
      if (near < INF) s += 3 / (1 + near);
      if (n === ai.goal) s += 1.5;
      s += Math.random() * 0.6;
      const sc = s / (1 + r.dist[n] * 0.45);
      if (sc > bs) { bs = sc; best = n; }
    }
    if ((best < 0 || Math.random() < lvl.err) && r.order.length > 1) {
      const pool = r.order.filter(n => n !== here && r.dist[n] <= 6);
      if (pool.length) best = pool[(Math.random() * pool.length) | 0];
    }
    ai.goal = best;
    ai.path = best >= 0 ? pathTo(r, best) : [];
  }

  function botControl(p, dt) {
    const ai = p.ai, here = tileOf(p);
    ai.t -= dt;
    if (ai.t <= 0) { ai.t = BOT_LEVEL[cfg.level].think * rand(0.8, 1.3); plan(p, here); }
    let bomb = false;
    if (ai.wantBomb) { bomb = true; ai.wantBomb = false; }

    const nearC = Math.abs(p.x - X(here) - 0.5) < 0.06 && Math.abs(p.y - Y(here) - 0.5) < 0.06;
    let target;
    for (;;) {
      if (!ai.path.length) { target = here; break; }
      if (ai.path[0] === here) { if (nearC) { ai.path.shift(); continue; } target = here; break; }
      target = ai.path[0]; break;
    }
    if (target !== here && Math.abs(X(target) - X(here)) + Math.abs(Y(target) - Y(here)) !== 1) {
      ai.path = []; ai.t = 0; target = here;
    }
    const ex = X(target) + 0.5 - p.x, ey = Y(target) + 0.5 - p.y;
    if (Math.abs(ex) < 0.01 && Math.abs(ey) < 0.01) return { dir: null, bomb };
    let dir;
    if (target !== here) dir = X(target) !== X(here) ? (ex > 0 ? 'right' : 'left') : (ey > 0 ? 'down' : 'up');
    else dir = Math.abs(ex) > Math.abs(ey) ? (ex > 0 ? 'right' : 'left') : (ey > 0 ? 'down' : 'up');
    return { dir, bomb, maxd: Math.abs(ex) + Math.abs(ey) };
  }

  // ---------------------------------------------------------------- update
  function updatePlayer(p, dt) {
    if (!p.alive) { p.deathT += dt; return; }
    p.flash = Math.max(0, p.flash - dt);
    if (p.disease) {
      p.diseaseT -= dt;
      if (p.diseaseT <= 0) p.disease = null;
      else if (p.disease === 'autodrop') placeBomb(p);
    }
    let dir = null, wantBomb = false, maxd = null;
    if (p.ai) {
      const r = botControl(p, dt); dir = r.dir; wantBomb = r.bomb; maxd = r.maxd ?? null;
    } else {
      const b = BIND[p.kind];
      dir = humanDir(b);
      wantBomb = b.bomb.some(k => pressed.has(k));
      if (dir && p.disease === 'reverse') dir = OPP[dir];
    }
    if (wantBomb && placeBomb(p) && p.ai) { p.ai.t = 0; p.ai.path = []; }
    p.moving = false;
    if (dir) {
      p.dir = dir;
      const [dx, dy] = DIRS[dir];
      let d = speedOf(p) * dt;
      if (maxd != null) d = Math.min(d, maxd);
      p.moving = tryMove(p, dx, dy, d);
      if (p.moving) p.anim += dt * speedOf(p);
      else if (p.ai) p.ai.t = Math.min(p.ai.t, 0.05);
    }
    const i = tileOf(p);
    if (items[i]) pickup(p, items[i], i);
  }

  function pickup(p, type, i) {
    delete items[i];
    p.flash = 0.3;
    switch (type) {
      case 'bomb': p.maxBombs = Math.min(8, p.maxBombs + 1); break;
      case 'fire': p.range = Math.min(8, p.range + 1); break;
      case 'speed': p.speed = Math.min(7, p.speed + 0.6); break;
      case 'kick': p.kick = true; break;
      case 'maxfire': p.range = 8; break;
      case 'skull': {
        let d; do { d = DISEASES[(Math.random() * DISEASES.length) | 0]; } while (p.ai && d === 'reverse');
        p.disease = d; p.diseaseT = DISEASE_T;
        sfx.skull();
        floatText(p, DISEASE_TXT[d], '#c7ff5a');
        return;
      }
    }
    sfx.pickup();
  }

  function floatText(p, text, color) {
    particles.push({ x: p.x * T, y: (p.y - 0.6) * T, vx: 0, vy: -30, life: 1.2, max: 1.2, text, color, size: 0 });
  }

  function update(dt) {
    clock += dt;
    if (banner) { banner.t += dt; if (banner.t > banner.dur) banner = null; }
    shake = Math.max(0, shake - dt * 30);
    updateParticles(dt);
    if (phase === 'intro') {
      introT -= dt;
      if (introT <= 0) { phase = 'play'; banner = { text: 'GO!', t: 0, dur: 0.7 }; sfx.go(); }
      return;
    }
    if (phase !== 'play' && phase !== 'ending') return;

    if (phase === 'play') {
      timeLeft -= dt;
      if (timeLeft <= 0 && !sd.on) {
        timeLeft = 0; sd.on = true;
        banner = { text: 'COLLAPSE!', t: 0, dur: 1.8, color: '#ff5a3c' };
        sfx.hurry();
      }
    }
    if (sd.on) {
      sd.t -= dt;
      while (sd.t <= 0 && sd.i < sd.order.length) { sd.t += 0.12; dropBlock(sd.order[sd.i++]); }
    }

    for (const p of players) updatePlayer(p, dt);

    for (const b of bombs) {
      b.timer -= dt; b.age += dt;
      for (const p of b.pass) if (!p.alive || tileOf(p) !== I(b.x, b.y)) b.pass.delete(p);
      if (b.moving) {
        if (b.prog === 0) {
          const nx = b.x + b.dx, ny = b.y + b.dy, ni = I(nx, ny);
          const free = inside(nx, ny) && grid[ni] === EMPTY && !bombAt(nx, ny) && !players.some(p => p.alive && tileOf(p) === ni);
          if (!free) b.moving = false;
        }
        if (b.moving) {
          b.prog += dt * 9;
          if (b.prog >= 1) { b.x += b.dx; b.y += b.dy; b.prog = 0; }
        }
      }
    }
    for (let guard = 0, again = true; again && guard < 64; guard++) {
      again = false;
      for (const b of bombs.slice()) {
        if (b.timer <= 0 || flames[I(b.x, b.y)]) { explode(b); again = true; }
      }
    }

    for (const k in flames) { flames[k].t -= dt; if (flames[k].t <= 0) delete flames[k]; }
    for (const k in burning) {
      burning[k] -= dt;
      if (burning[k] <= 0) {
        delete burning[k];
        if (grid[k] === BURN) {
          grid[k] = EMPTY;
          if (hidden[k]) { items[k] = hidden[k]; delete hidden[k]; }
        }
      }
    }

    for (const p of players) if (p.alive && flames[tileOf(p)]) kill(p);

    const alive = players.filter(p => p.alive);
    if (phase === 'play' && alive.length <= 1) { phase = 'ending'; endT = 1.6; }
    if (phase === 'ending') { endT -= dt; if (endT <= 0) finishRound(); }
  }

  function updateParticles(dt) {
    for (const q of particles) {
      q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt;
      if (!q.text) q.vy += 600 * dt;
    }
    particles = particles.filter(q => q.life > 0);
  }

  // ---------------------------------------------------------------- round flow / UI
  function finishRound() {
    const alive = players.filter(p => p.alive);
    const winner = alive.length === 1 ? alive[0] : null;
    if (winner) match.scores[winner.slot]++;
    const champion = winner && match.scores[winner.slot] >= cfg.wins ? winner : null;
    phase = 'result'; resultT = 0;
    if (winner) sfx.win();
    $('resTitle').textContent = champion ? `${champion.name} wins the match!`
      : winner ? `${winner.name} takes round ${match.round}` : 'Draw — nobody survived';
    $('resTitle').style.color = winner ? winner.pal.body : '';
    const rf = $('resFace');
    rf.style.display = winner ? 'block' : 'none';
    uiAnims = uiAnims.filter(a => a.canvas !== rf);
    if (winner) { rf.style.setProperty('--c', winner.pal.body); paintFace(rf, winner.slot); uiAnims.push({ canvas: rf, slot: winner.slot, kind: 'cheer' }); }
    $('resScores').innerHTML = players.map(p =>
      `<div class="score" style="--c:${p.pal.body}"><b>${esc(p.name)}</b><span>${labelFor(p.kind)}</span>` +
      `<span class="pips">${'●'.repeat(match.scores[p.slot])}${'○'.repeat(Math.max(0, cfg.wins - match.scores[p.slot]))}</span></div>`
    ).join('');
    const btns = $('resButtons');
    btns.innerHTML = '';
    if (champion) {
      $('resHint').textContent = '';
      btns.append(button('Rematch', () => startMatch(), true), button('Menu', backToMenu));
      match.over = true;
    } else {
      $('resHint').textContent = 'Press Space / Enter for the next round';
      btns.append(button('Next round', continueFromResult, true));
    }
    showOverlay('result');
    updateHud();
  }
  function continueFromResult() {
    if (phase !== 'result') return;
    if (match.over) startMatch(); else startRound();
  }
  function button(text, fn, primary) {
    const b = document.createElement('button');
    b.textContent = text; if (primary) b.className = 'primary';
    b.onclick = () => { ensureAudio(); b.blur(); fn(); };
    return b;
  }
  function backToMenu() { phase = 'menu'; closeSelect(); paused = false; showOverlay('menu'); renderSlots(); }
  function togglePause(force) {
    if (phase === 'menu' || phase === 'result') return;
    paused = force === true ? true : !paused;
    showOverlay(paused ? 'pause' : null);
  }
  function showOverlay(id) {
    for (const o of ['menu', 'select', 'result', 'pause']) $(o).classList.toggle('hidden', o !== id);
    $('hud').style.visibility = id === 'menu' || id === 'select' ? 'hidden' : 'visible';
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
  }

  const labelFor = k => ({ p1: 'Player 1 · WASD + Space', p2: 'Player 2 · Arrows + Enter', bot: 'Bot', off: '— empty —' })[k];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function renderSlots() {
    const el = $('slots');
    el.innerHTML = '';
    uiAnims = uiAnims.filter(a => a.canvas.isConnected);
    cfg.slots.forEach((k, i) => {
      const row = document.createElement('div');
      row.className = 'slot'; row.style.setProperty('--c', PAL[i].body);
      row.innerHTML = `<span class="sw"></span><span class="nm">${PAL[i].color}</span>`;
      const b = document.createElement('button');
      b.textContent = labelFor(k);
      b.onclick = () => {
        const order = ['p1', 'p2', 'bot', 'off'];
        let j = order.indexOf(k);
        for (let n = 0; n < 4; n++) {
          j = (j + 1) % 4;
          const c = order[j];
          if ((c === 'p1' || c === 'p2') && cfg.slots.some((s, si) => si !== i && s === c)) continue;
          cfg.slots[i] = c; break;
        }
        renderSlots();
      };
      row.append(b);
      el.append(row);
    });
  }
  $('start').onclick = () => {
    ensureAudio();
    if (cfg.slots.filter(s => s !== 'off').length < 2) { $('menuMsg').textContent = 'Need at least two fighters.'; return; }
    $('menuMsg').textContent = '';
    cfg.wins = +$('wins').value; cfg.level = $('level').value;
    $('start').blur();
    openSelect();
  };
  // ---------------------------------------------------------------- character select
  // Tile 0 is "Random", tile i+1 is avatars[i]. Humans move a cursor with their own keys and lock
  // with their bomb key; moving again un-locks. Bots always take Random. A locked character is
  // unavailable to everyone else, and Random resolves to unused characters when the match starts.
  const SEL_COLS = 5;
  let sel = null;
  const humanSlots = () => cfg.slots.map((k, i) => (k === 'p1' || k === 'p2' ? i : -1)).filter(i => i >= 0);

  function openSelect() {
    const humans = humanSlots();
    if (!avatars.some(a => a.sprite) || !humans.length) { sel = { humans: [], locked: {} }; confirmSelect(); return; }
    sel = { humans, cursor: {}, locked: {}, countdown: 0, tiles: [], panels: {} };
    humans.forEach((s, n) => { sel.cursor[s] = Math.min(n + 1, avatars.length); });
    phase = 'select';
    showOverlay('select');   // shown first so the slide-in animations start when the panels are added
    buildSelectGrid();
    buildSelectPanels();
    renderSelect();
  }

  // Stop the select screen's animated canvases once it is left.
  function closeSelect() {
    sel = null;
    const box = $('select');
    uiAnims = uiAnims.filter(a => !(box.contains && box.contains(a.canvas)));
  }

  // Fighter panels: humans get the two big panels (left, then right), bots and empty slots
  // the small ones underneath. Each panel slides in from its own side.
  function buildSelectPanels() {
    const rank = s => ({ p1: 0, p2: 0, bot: 1, off: 2 })[cfg.slots[s]];
    const order = [0, 1, 2, 3].sort((a, b) => rank(a) - rank(b) || a - b);
    $('selLeft').innerHTML = ''; $('selRight').innerHTML = '';
    order.forEach((s, pos) => {
      const k = cfg.slots[s], left = pos % 2 === 0, big = pos < 2;
      const el = document.createElement('div');
      el.className = `fighter ${big ? 'big' : 'small'} ${left ? 'side-l' : 'side-r'}${k === 'off' ? ' off' : ''}`;
      el.style.setProperty('--c', PAL[s].body);
      const label = { p1: 'P1', p2: 'P2', bot: 'CPU', off: '' }[k];
      el.innerHTML = `<div class="bg"></div><div class="label">${label}</div><div class="stage"></div>` +
        `<div class="info"><div class="fname"></div><div class="fst"></div></div><div class="stamp">Ready!</div>`;
      (left ? $('selLeft') : $('selRight')).append(el);
      sel.panels[s] = { el, shown: null, anim: null };
    });
  }

  const tileOwner = (tile, except) => tile === 0 ? -1 : sel.humans.find(s => s !== except && sel.locked[s] === tile) ?? -1;

  function tryLock(s) {
    const c = sel.cursor[s];
    if (sel.locked[s] != null) return;
    if (c > 0 && !avatars[c - 1].sprite) { sfx.deny(); return; }
    if (tileOwner(c, s) >= 0) { sfx.deny(); return; }
    sel.locked[s] = c; sfx.lock();
  }

  function selectKey(code) {
    const total = avatars.length + 1;
    let changed = false;
    for (const s of sel.humans) {
      const b = BIND[cfg.slots[s]];
      let d = null;
      if (code === b.left) d = -1; else if (code === b.right) d = 1;
      else if (code === b.up) d = -SEL_COLS; else if (code === b.down) d = SEL_COLS;
      if (d != null) {
        if (sel.locked[s] != null) { delete sel.locked[s]; sfx.tick(); changed = true; continue; } // un-lock first
        let c = sel.cursor[s];
        if (Math.abs(d) === 1) c = (c + d + total) % total;
        else if (c + d >= 0 && c + d < total) c += d;
        if (c !== sel.cursor[s]) { sel.cursor[s] = c; sfx.tick(); changed = true; }
      } else if (b.bomb.includes(code)) { tryLock(s); changed = true; }
    }
    if (!changed) return;
    sel.countdown = sel.humans.every(h => sel.locked[h] != null) ? 1.5 : 0;
    renderSelect();
  }

  function tickSelect(dt) {
    if (!sel || !sel.countdown) return;
    sel.countdown -= dt;
    if (sel.countdown <= 0) { sel.countdown = 0; confirmSelect(); return; }
    $('selHint').textContent = `Fight in ${Math.ceil(sel.countdown)}…  (move to change your pick)`;
    $('selHint').classList.add('go');
  }

  function confirmSelect() {
    const used = new Set();
    cfg.faces = [-1, -1, -1, -1];
    for (const s of sel.humans) { const t = sel.locked[s]; if (t > 0) { cfg.faces[s] = t - 1; used.add(t - 1); } }
    for (let s = 0; s < 4; s++) {                     // bots + humans who chose Random
      if (cfg.slots[s] === 'off' || cfg.faces[s] >= 0) continue;
      const pool = avatars.map((_, i) => i).filter(i => avatars[i].sprite && !used.has(i));
      if (!pool.length) continue;                     // out of colleagues: robot fallback
      const pick = pool[(Math.random() * pool.length) | 0];
      cfg.faces[s] = pick; used.add(pick);
    }
    closeSelect();
    startMatch();
  }

  function buildSelectGrid() {
    const grid = $('selGrid');
    grid.innerHTML = '';
    grid.style.gridTemplateColumns = `repeat(${SEL_COLS}, 1fr)`;
    for (let t = 0; t <= avatars.length; t++) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.title = t === 0 ? 'Random' : avatars[t - 1].name;
      if (t === 0) tile.innerHTML = '<div class="q">?</div>';
      else {
        const a = avatars[t - 1], cvs = document.createElement('canvas');
        if (a.portrait) { cvs.className = 'pface'; paintPortrait(cvs, a.portrait, null, true); }   // face icon
        else {
          paintSprite(cvs, a.sprite);
          uiAnims.push({ canvas: cvs, avatar: t - 1, kind: 'walk', active: () => !!sel && sel.humans.some(s => sel.cursor[s] === t && sel.locked[s] == null) });
        }
        tile.append(cvs);
      }
      const tags = document.createElement('div');
      tags.className = 'tags';
      tile.append(tags);
      tile.onclick = () => {                          // mouse: drives the first human player
        if (!sel || !sel.humans.length) return;
        const s = sel.humans[0];
        delete sel.locked[s];
        sel.cursor[s] = t;
        tryLock(s);
        sel.countdown = sel.humans.every(h => sel.locked[h] != null) ? 1.5 : 0;
        renderSelect();
      };
      grid.append(tile);
      sel.tiles.push(tile);
    }
  }

  function renderSelect() {
    // grid: cursors and taken tiles
    sel.tiles.forEach((tile, t) => {
      const here = sel.humans.filter(s => sel.cursor[s] === t);
      const owner = tileOwner(t, -1);
      tile.classList.toggle('hover', here.length > 0);
      tile.classList.toggle('taken', owner >= 0);
      if (here.length) tile.style.setProperty('--c', PAL[here[0]].body);
      if (owner >= 0) tile.style.setProperty('--t', PAL[owner].body);
      tile.querySelector('.tags').innerHTML = here.map(s =>
        `<span class="tag" style="--c:${PAL[s].body}">${cfg.slots[s] === 'p1' ? 'P1' : 'P2'}${sel.locked[s] === t ? ' ✓' : ''}</span>`).join('');
    });
    // fighter panels: the portrait is only replaced (and swipes in) when the shown character changes
    for (const s of Object.keys(sel.panels).map(Number)) {
      const P = sel.panels[s], k = cfg.slots[s];
      const human = k === 'p1' || k === 'p2';
      const locked = human && sel.locked[s] != null;
      const t = human ? (sel.locked[s] ?? sel.cursor[s]) : k === 'bot' ? 0 : -1;   // -1: empty slot
      const taken = human && !locked && t > 0 && tileOwner(t, s) >= 0;
      if (P.shown !== t) {
        P.shown = t;
        const stage = P.el.querySelector('.stage');
        stage.innerHTML = '';
        P.anim = null;
        stage.classList.remove('photo');
        if (t < 0) stage.innerHTML = '<div class="q">–</div>';
        else {
          const cvs = document.createElement('canvas');
          cvs.className = 'port enter' + (t === 0 ? ' silhouette' : '');
          const a = t > 0 ? avatars[t - 1] : null;
          const usePhoto = a ? !!a.portrait : avatars.some(v => v.portrait);
          stage.classList.toggle('photo', usePhoto);
          if (a && a.portrait) { paintPortrait(cvs, a.portrait); P.anim = { canvas: cvs, avatar: t - 1, kind: 'pidle' }; }
          else if (a) { paintSprite(cvs, a.sprite); P.anim = { canvas: cvs, avatar: t - 1, kind: 'walk' }; }
          else {                                                          // Random: shuffling silhouettes
            const first = avatars.find(v => usePhoto ? v.portrait : v.sprite);
            if (first) usePhoto ? paintPortrait(cvs, first.portrait) : paintSprite(cvs, first.sprite);
            P.anim = { canvas: cvs, kind: 'shuffle', seed: s * 5, portraits: usePhoto };
          }
          if (P.anim) uiAnims.push(P.anim);
          stage.append(cvs);
        }
      }
      if (P.anim && t > 0) {
        const portrait = !!avatars[t - 1].portrait;
        const kind = portrait ? (locked ? 'pwin' : 'pidle') : (locked ? 'cheer' : 'walk');
        if (P.anim.kind !== kind && portrait) paintPortrait(P.anim.canvas, avatars[t - 1].portrait, locked ? avatars[t - 1].portrait.win[0] : null);
        P.anim.kind = kind;
      }
      P.el.classList.toggle('locked', locked);
      P.el.classList.toggle('taken', taken);
      P.el.querySelector('.fname').textContent = t > 0 ? avatars[t - 1].name : t === 0 ? 'Random' : 'Empty';
      P.el.querySelector('.fst').textContent =
        !human ? (k === 'bot' ? 'CPU · random pick' : 'No fighter') : locked ? 'Ready!' : taken ? 'Already taken' : 'Choosing…';
    }
    if (!sel.countdown) {
      const hints = sel.humans.map(s => cfg.slots[s] === 'p1' ? 'P1: WASD + Space' : 'P2: Arrows + Enter');
      $('selHint').textContent = `${hints.join('   ·   ')}   ·   Esc: back`;
      $('selHint').classList.remove('go');
    }
  }
  $('selBack').onclick = backToMenu;

  $('resume').onclick = () => togglePause();
  $('quit').onclick = backToMenu;

  function buildHud() {
    $('cards').innerHTML = players.map(p =>
      `<div class="card" id="card${p.slot}" style="--c:${p.pal.body}"><canvas class="face"></canvas><b>${esc(p.name)}</b>` +
      `<span class="pips"></span><span class="stats"></span></div>`).join('');
    for (const p of players) paintFace($('card' + p.slot).querySelector('canvas'), p.slot);
    updateHud();
  }
  function updateHud() {
    for (const p of players) {
      const c = $('card' + p.slot); if (!c) continue;
      c.classList.toggle('dead', !p.alive);
      c.querySelector('.pips').textContent = '●'.repeat(match.scores[p.slot]) + '○'.repeat(Math.max(0, cfg.wins - match.scores[p.slot]));
      c.querySelector('.stats').textContent = `B${p.maxBombs} F${p.range} S${Math.round((p.speed - 3.6) / 0.6) + 1}${p.kick ? ' K' : ''}` +
        (p.disease ? ' · ' + DISEASE_TXT[p.disease] : '');
    }
    const t = Math.ceil(timeLeft);
    const clk = $('clock');
    clk.textContent = sd && sd.on ? '0:00' : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    clk.classList.toggle('hurry', timeLeft < 20);
  }

  // ---------------------------------------------------------------- rendering
  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function makeCanvas(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return c;
  }
  const floorImg = makeCanvas(W * T, H * T, g => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      g.fillStyle = (x + y) % 2 ? '#1d2b35' : '#21313c';
      g.fillRect(x * T, y * T, T, T);
      g.strokeStyle = '#ffffff0a'; g.lineWidth = 1;
      g.strokeRect(x * T + 4.5, y * T + 4.5, T - 9, T - 9);
      g.fillStyle = '#ffffff10';
      g.fillRect(x * T + T / 2 - 1, y * T + T / 2 - 1, 2, 2);
    }
  });
  const wallImg = makeCanvas(T, T, g => {
    g.fillStyle = '#26313b'; rr(g, 1, 1, T - 2, T - 2, 7); g.fill();
    g.fillStyle = '#56687a'; rr(g, 3, 3, T - 6, T - 9, 6); g.fill();
    g.fillStyle = '#7a8fa2'; rr(g, 7, 6, T - 14, 5, 2.5); g.fill();
    g.fillStyle = '#3c4b59';
    for (const [x, y] of [[10, 17], [T - 10, 17], [10, T - 13], [T - 10, T - 13]]) { g.beginPath(); g.arc(x, y, 2.3, 0, 7); g.fill(); }
    g.strokeStyle = '#47586a'; g.lineWidth = 2; g.beginPath(); g.moveTo(14, T / 2 + 2); g.lineTo(T - 14, T / 2 + 2); g.stroke();
  });
  const crateImg = makeCanvas(T, T, g => {
    g.fillStyle = '#5b3416'; rr(g, 3, 3, T - 6, T - 6, 6); g.fill();
    g.fillStyle = '#b97a3d'; rr(g, 6, 6, T - 12, T - 12, 4); g.fill();
    g.strokeStyle = '#8a5326'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(6, T / 3 + 2); g.lineTo(T - 6, T / 3 + 2); g.moveTo(6, (2 * T) / 3 - 2); g.lineTo(T - 6, (2 * T) / 3 - 2); g.stroke();
    g.strokeStyle = '#9c612e'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(9, T - 9); g.lineTo(T - 9, 9); g.stroke();
    g.fillStyle = '#e0aa6e'; g.fillRect(8, 7, T - 16, 2);
    g.fillStyle = '#3a210d';
    for (const [x, y] of [[9, 9], [T - 9, 9], [9, T - 9], [T - 9, T - 9]]) { g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill(); }
  });

  function drawItem(type, i) {
    const x = X(i) * T, y = Y(i) * T, bob = Math.sin(clock * 4 + i) * 2;
    const cx = x + T / 2, cy = y + T / 2 + bob;
    ctx.fillStyle = '#0006'; rr(ctx, x + 8, y + 10, T - 14, T - 14, 7); ctx.fill();
    ctx.fillStyle = ITEM_BG[type]; rr(ctx, x + 6, y + 6 + bob, T - 12, T - 12, 7); ctx.fill();
    ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    switch (type) {
      case 'bomb':
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx - 3, cy + 2, 8, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('+', cx + 9, cy - 7);
        break;
      case 'fire': case 'maxfire':
        flameIcon(cx, cy + (type === 'maxfire' ? -3 : 1), type === 'maxfire' ? 0.8 : 1);
        if (type === 'maxfire') {
          ctx.fillStyle = '#fff'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('MAX', cx, cy + 11);
        }
        break;
      case 'speed':
        ctx.beginPath();
        ctx.moveTo(cx - 9, cy - 7); ctx.lineTo(cx - 2, cy); ctx.lineTo(cx - 9, cy + 7);
        ctx.moveTo(cx + 0, cy - 7); ctx.lineTo(cx + 7, cy); ctx.lineTo(cx + 0, cy + 7);
        ctx.stroke();
        break;
      case 'kick':
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx + 5, cy, 6, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx - 11, cy - 5); ctx.lineTo(cx - 4, cy - 5); ctx.moveTo(cx - 12, cy); ctx.lineTo(cx - 3, cy);
        ctx.moveTo(cx - 11, cy + 5); ctx.lineTo(cx - 4, cy + 5); ctx.stroke();
        break;
      case 'skull':
        ctx.fillStyle = '#c7ff5a'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('?!', cx, cy + 1);
        break;
    }
    ctx.lineCap = 'butt';
  }
  function flameIcon(cx, cy, s) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.bezierCurveTo(9, -2, 9, 9, 0, 9); ctx.bezierCurveTo(-9, 9, -9, -2, 0, -11); ctx.fill();
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath(); ctx.moveTo(0, -3); ctx.bezierCurveTo(4, 2, 4, 7, 0, 7); ctx.bezierCurveTo(-4, 7, -4, 2, 0, -3); ctx.fill();
    ctx.restore();
  }

  function drawBomb(b) {
    const px = (b.x + b.dx * b.prog + 0.5) * T, py = (b.y + b.dy * b.prog + 0.5) * T;
    const fast = b.timer < 0.8;
    const pulse = 1 + 0.07 * Math.sin(b.age * (fast ? 32 : 10));
    const r = T * 0.3 * pulse;
    ctx.fillStyle = '#0007'; ctx.beginPath(); ctx.ellipse(px + 2, py + T * 0.3, r * 0.9, r * 0.35, 0, 0, 7); ctx.fill();
    const g = ctx.createRadialGradient(px - r * 0.35, py - r * 0.35, r * 0.1, px, py, r);
    g.addColorStop(0, fast && Math.sin(b.age * 32) > 0 ? '#ff6b5a' : '#5a6270');
    g.addColorStop(1, '#0d0f14');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff40'; ctx.beginPath(); ctx.ellipse(px - r * 0.35, py - r * 0.4, r * 0.28, r * 0.16, -0.6, 0, 7); ctx.fill();
    // fuse cap & spark
    ctx.fillStyle = '#3a3f48'; ctx.fillRect(px + r * 0.35, py - r * 1.0, 6, 6);
    ctx.strokeStyle = '#c9b27a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + r * 0.5, py - r * 0.95); ctx.quadraticCurveTo(px + r * 0.9, py - r * 1.5, px + r * 1.1, py - r * 1.2); ctx.stroke();
    const sp = 2.5 + Math.random() * 2.5;
    ctx.fillStyle = Math.random() < 0.5 ? '#ffe14d' : '#ff8a2a';
    ctx.beginPath(); ctx.arc(px + r * 1.1, py - r * 1.2, sp, 0, 7); ctx.fill();
  }

  function drawFlame(i, f) {
    const x = X(i) * T, y = Y(i) * T, a = f.t / FLAME_T;
    const k = Math.min(1, a * 1.8) * (0.85 + 0.15 * Math.sin(clock * 40 + i));
    const layers = [['#ff4a1c', 0.86], ['#ffaa22', 0.6], ['#fff4b8', 0.32]];
    for (const [col, w] of layers) {
      const s = T * w * k;
      ctx.fillStyle = col;
      if (f.m & 1) { rr(ctx, x, y + (T - s) / 2, T, s, s / 2.2); ctx.fill(); }
      if (f.m & 2) { rr(ctx, x + (T - s) / 2, y, s, T, s / 2.2); ctx.fill(); }
      if (f.m === 3) { ctx.beginPath(); ctx.arc(x + T / 2, y + T / 2, s * 0.62, 0, 7); ctx.fill(); }
    }
  }

  function drawPlayer(p) {
    if (!p.alive && p.deathT > 1.1) return;
    const px = p.x * T, py = p.y * T;
    const step = p.moving ? Math.sin(p.anim * 7) : 0;
    const bob = Math.abs(step) * -2.5;
    ctx.save();
    if (!p.alive) {
      const k = p.deathT / 1.1;
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.translate(px, py); ctx.rotate(k * 8); ctx.scale(1 + k * 0.6, 1 - k * 0.7); ctx.translate(-px, -py);
    }
    const r = T * 0.3, by = py - 5 + bob;
    ctx.fillStyle = '#0007'; ctx.beginPath(); ctx.ellipse(px, py + T * 0.33, r * 0.95, r * 0.32, 0, 0, 7); ctx.fill();
    const spr = spriteOf(p.slot);
    if (spr) { drawSprite(p, spr, px, py); ctx.restore(); return; }
    // feet
    ctx.fillStyle = p.pal.dark;
    ctx.beginPath(); ctx.ellipse(px - 8, py + T * 0.28 - Math.max(0, step) * 4, 6, 4, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(px + 8, py + T * 0.28 - Math.max(0, -step) * 4, 6, 4, 0, 0, 7); ctx.fill();
    // antenna
    ctx.strokeStyle = p.pal.dark; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 3, by - r + 1); ctx.lineTo(px + 6, by - r - 9); ctx.stroke();
    ctx.fillStyle = p.disease ? (Math.sin(clock * 20) > 0 ? '#c7ff5a' : '#4a5a20') : p.pal.light;
    ctx.beginPath(); ctx.arc(px + 6, by - r - 10, 3.2, 0, 7); ctx.fill();
    // body
    ctx.fillStyle = p.pal.body; ctx.strokeStyle = p.pal.dark; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, by, r, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff30'; ctx.beginPath(); ctx.ellipse(px - r * 0.35, by - r * 0.45, r * 0.35, r * 0.2, -0.5, 0, 7); ctx.fill();
    // visor / face
    if (p.dir !== 'up') {
      const lx = p.dir === 'left' ? -4 : p.dir === 'right' ? 4 : 0;
      ctx.fillStyle = '#0f1d27'; rr(ctx, px - r * 0.72 + lx, by - r * 0.32, r * 1.44, r * 0.62, 6); ctx.fill();
      const blink = (clock + p.slot * 1.3) % 3.2 < 0.12;
      ctx.fillStyle = !p.alive ? '#ff4040' : p.pal.light;
      if (blink) { ctx.fillRect(px - 7 + lx * 1.4, by - 1, 5, 2); ctx.fillRect(px + 2 + lx * 1.4, by - 1, 5, 2); }
      else { rr(ctx, px - 7 + lx * 1.4, by - 5, 5, 8, 2); ctx.fill(); rr(ctx, px + 2 + lx * 1.4, by - 5, 5, 8, 2); ctx.fill(); }
    } else {
      ctx.fillStyle = p.pal.dark; rr(ctx, px - 6, by - 4, 12, 8, 3); ctx.fill();
    }
    if (p.flash > 0) { ctx.globalAlpha = p.flash / 0.3 * 0.6; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, by, r + 2, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  // Colleague look: animated pixel sprite (2× scale) standing on a player-coloured ring.
  function drawSprite(p, spr, px, py) {
    const dir = p.dir || 'down';
    const frame = p.moving ? Math.floor(p.anim * 2.6) % 4 : 0;
    const blinking = !p.moving && (clock + p.slot * 1.3) % 3.2 < 0.14;
    // Big-head look: the sprite's body with the detailed portrait head (portraits.js) on top.
    const a = avatars[cfg.faces[p.slot]], head = a && a.portrait && a.portrait.head;
    let img;
    if (head && spr.body) img = spr.body[dir][frame];
    else if (p.moving) img = spr[dir][frame];
    else if (spr.blink[dir] && blinking) img = spr.blink[dir];
    else img = spr[dir][0];
    // team ring under the feet
    ctx.strokeStyle = p.pal.body; ctx.lineWidth = 2.5;
    ctx.fillStyle = p.pal.body + '40';
    ctx.beginPath(); ctx.ellipse(px, py + 17, 15, 6, 0, 0, 7); ctx.fill(); ctx.stroke();
    if (p.disease) { ctx.fillStyle = Math.sin(clock * 20) > 0 ? '#9dff3a55' : '#9dff3a20'; ctx.beginPath(); ctx.ellipse(px, py, 20, 24, 0, 0, 7); ctx.fill(); }
    const w = SPR_W * 2, h = SPR_H * 2;
    const dx = Math.round(px - w / 2), dy = Math.round(py + 21 - h);
    ctx.imageSmoothingEnabled = false;
    if (p.flash > 0 || !p.alive) ctx.filter = !p.alive ? 'sepia(1) saturate(4) hue-rotate(-40deg)' : 'brightness(2.2)';
    ctx.drawImage(img, dx, dy, w, h);
    let topY = dy;
    if (head && spr.body) {
      // The sprite torso starts at canvas row 17 (drawn at 2× = 34 px); the body dips 2 px on step frames.
      const himg = dir === 'up' ? head.back : blinking ? head.blink : head.front;
      const bob = frame % 2 === 1 ? 2 : 0;
      const hx = Math.round(px - himg.width / 2) + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0);
      const hy = dy + 34 + bob - head.neckY;
      ctx.drawImage(himg, hx, hy);
      topY = hy + head.top;
    }
    ctx.filter = 'none';
    ctx.imageSmoothingEnabled = true;
    // small team marker above the head
    if (p.alive) {
      const my = topY - 2 + Math.sin(clock * 5 + p.slot) * 1.5;
      ctx.fillStyle = p.pal.body; ctx.strokeStyle = '#0b1117'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px - 5, my - 6); ctx.lineTo(px + 5, my - 6); ctx.lineTo(px, my); ctx.closePath(); ctx.stroke(); ctx.fill();
    }
  }

  function render() {
    ctx.save();
    if (shake > 0) ctx.translate(rand(-shake, shake) * 0.5, rand(-shake, shake) * 0.5);
    ctx.drawImage(floorImg, 0, 0);
    if (phase === 'menu') { ctx.fillStyle = '#0b1117'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.restore(); return; }

    // shadows, then solid tiles
    ctx.fillStyle = '#00000055';
    for (let i = 0; i < W * H; i++) if (grid[i] !== EMPTY) ctx.fillRect(X(i) * T + 5, Y(i) * T + 6, T, T);
    for (let i = 0; i < W * H; i++) {
      const g = grid[i];
      if (g === WALL) ctx.drawImage(wallImg, X(i) * T, Y(i) * T);
      else if (g === CRATE) ctx.drawImage(crateImg, X(i) * T, Y(i) * T);
      else if (g === BURN) {
        const k = (burning[i] || 0) / BURN_T;
        ctx.globalAlpha = k; ctx.drawImage(crateImg, X(i) * T, Y(i) * T); ctx.globalAlpha = 1;
        ctx.fillStyle = `rgba(255,${120 + 100 * (1 - k)},40,${0.7 * k})`; rr(ctx, X(i) * T + 3, Y(i) * T + 3, T - 6, T - 6, 6); ctx.fill();
      }
    }
    for (const k in items) drawItem(items[k], +k);
    for (const b of bombs) drawBomb(b);
    ctx.globalCompositeOperation = 'lighter';
    for (const k in flames) drawFlame(+k, flames[k]);
    ctx.globalCompositeOperation = 'source-over';
    for (const p of players.slice().sort((a, b) => a.y - b.y)) drawPlayer(p);

    for (const q of particles) {
      const a = Math.max(0, q.life / q.max);
      ctx.globalAlpha = a;
      if (q.text) {
        ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(q.text, q.x, q.y);
        ctx.fillStyle = q.color; ctx.fillText(q.text, q.x, q.y);
      } else { ctx.fillStyle = q.color; ctx.fillRect(q.x, q.y, q.size, q.size); }
    }
    ctx.globalAlpha = 1;

    if (sd && sd.on && sd.i < sd.order.length) { // warning marker on next block
      const n = sd.order[sd.i];
      ctx.strokeStyle = `rgba(255,90,60,${0.5 + 0.5 * Math.sin(clock * 20)})`; ctx.lineWidth = 3;
      ctx.strokeRect(X(n) * T + 4, Y(n) * T + 4, T - 8, T - 8);
    }
    ctx.restore();

    if (banner) {
      const k = banner.t / banner.dur;
      const sc = k < 0.15 ? 0.6 + (k / 0.15) * 0.4 : 1;
      ctx.save();
      ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
      ctx.translate(cv.width / 2, cv.height / 2); ctx.scale(sc, sc);
      ctx.font = '900 64px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 10; ctx.strokeStyle = '#0b1117'; ctx.strokeText(banner.text, 0, 0);
      ctx.fillStyle = banner.color || '#ffb020'; ctx.fillText(banner.text, 0, 0);
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------- loop
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    if (!paused) {
      update(dt);
      if (phase === 'result') resultT += dt;
    }
    pressed.clear();
    hudT -= dt;
    if (hudT <= 0 && match && phase !== 'menu') { hudT = 0.15; updateHud(); }
    if (phase === 'select') tickSelect(dt);
    if (phase === 'menu' || phase === 'result' || phase === 'select') tickUiAnims(dt);
    render();
    requestAnimationFrame(frame);
  }

  renderSlots();
  showOverlay('menu');
  requestAnimationFrame(frame);
  if (typeof location !== 'undefined' && location.hash === '#demo') { // attract mode: four bots
    cfg.slots = ['bot', 'bot', 'bot', 'bot']; startMatch();
  }

  // Test hook (used by the headless smoke test only).
  if (typeof window !== 'undefined' && window.__BLAST_TEST__) {
    window.__BLAST_TEST__.api = {
      cfg, start: () => startMatch(), step: dt => { update(dt); if (phase === 'result') resultT += dt; render(); updateHud(); },
      get phase() { return phase; }, get players() { return players; }, get match() { return match; },
      get bombs() { return bombs; }, next: () => continueFromResult(),
    };
  }
})();
