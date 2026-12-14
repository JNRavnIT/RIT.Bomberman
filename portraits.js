'use strict';
// Detailed select-screen portraits: the same characters as the arena sprites (avatars.js), drawn
// waist-up at a much higher resolution from the same traits (colleagues/colleagues.js).
//
// Canvas 52×60. Head centre (26, 22), shoulders from row 38, the bust runs off the bottom edge.
// Shapes are math masks (ellipses, capsules, polygons) filled pixel by pixel with simple volume
// shading (light from the upper left), so nothing is anti-aliased. A dark outline goes round the
// whole figure at the end.
//
// Poses
//   stance   standard pose while browsing: 'crossed' | 'hips' | 'guard' | 'thumbsup' | 'relaxed'
//   winPose  pose once the character is selected: 'fist' | 'both'
// build() returns { idle, blink, win: [2 frames], face: [x, y, size] } (face: square for grid icons).
window.PortraitKit = (() => {
  const W = 52, H = 60, CX = 26, CY = 22, RY = 13;
  const OUTLINE = '#120f16';
  const AK = window.AvatarKit;
  const { shade, mix } = AK.color;
  const DEFAULTS = Object.assign({}, AK.DEFAULTS, { stance: 'crossed', winPose: 'fist' });
  const FACES = {                                    // half width, superellipse power, chin taper
    oval: { rx: 10.5, n: 2, k: 0.3 },
    round: { rx: 11.5, n: 2.1, k: 0.14 },
    square: { rx: 11, n: 2.8, k: 0.2 },
  };
  const FACE_CROP = [11, 4, 30];

  // ---------------------------------------------------------------- mask helpers (pixel centres)
  const ell = (cx, cy, rx, ry, n = 2) => (x, y) => Math.abs((x + 0.5 - cx) / rx) ** n + Math.abs((y + 0.5 - cy) / ry) ** n <= 1;
  const cap = (x0, y0, x1, y1, r) => (x, y) => {
    const px = x + 0.5 - x0, py = y + 0.5 - y0, dx = x1 - x0, dy = y1 - y0;
    const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
    const ex = px - t * dx, ey = py - t * dy;
    return ex * ex + ey * ey <= r * r;
  };
  const poly = pts => (x, y) => {
    const px = x + 0.5, py = y + 0.5;
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  const rect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const or = (...ms) => (x, y) => ms.some(m => m(x, y));
  const and = (...ms) => (x, y) => ms.every(m => m(x, y));
  const not = m => (x, y) => !m(x, y);
  const mx = m => (x, y) => m(W - 1 - x, y);                       // mirror left <-> right
  const mpts = pts => pts.map(([x, y]) => [W - x, y]);

  // ---------------------------------------------------------------- one frame
  // pose: 'idle' | 'win'
  function render(t, pose, frame, blink) {
    const buf = new Array(W * H).fill(null);
    const set = (x, y, col) => { if (x >= 0 && y >= 0 && x < W && y < H) buf[y * W + x] = col; };
    const P = (x, y, w, h, col) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, col); };
    const P2 = (x, y, w, h, col) => { P(x, y, w, h, col); P(W - x - w, y, w, h, col); };   // mirrored pair
    const pts2 = (list, col) => { for (const [x, y] of list) { set(x, y, col); set(W - 1 - x, y, col); } };

    // Fill a mask with volume shading. o.outline: darker selective outline (for parts in front);
    // o.tex(x, y, col) may recolour a pixel (texture); o.flat: no shading.
    function fill(mask, base, o = {}) {
      const d1 = shade(base, -0.16), d2 = shade(base, -0.32), l1 = shade(base, 0.16), ol = shade(base, -0.55);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!mask(x, y)) continue;
        let col = base;
        if (!o.flat) {
          if (!mask(x + 1, y) || !mask(x, y + 1)) col = d2;
          else if (!mask(x + 2, y) || !mask(x + 1, y + 1)) col = d1;
          else if (!mask(x - 1, y) || !mask(x, y - 1)) col = l1;
        }
        if (o.outline && (!mask(x - 1, y) || !mask(x + 1, y) || !mask(x, y - 1) || (!mask(x, y + 1) && y < H - 1))) col = ol;
        if (o.tex) col = o.tex(x, y, col) || col;
        set(x, y, col);
      }
    }

    const win = pose === 'win';
    const C = {
      skin: t.skin, skinD: shade(t.skin, -0.13), skinDD: shade(t.skin, -0.27), skinL: shade(t.skin, 0.22),
      hair: t.hair, hairD: shade(t.hair, -0.3), hairL: shade(t.hair, 0.22),
      beard: t.beardColor || t.hair,
      top: t.top, topL: shade(t.top, 0.14), topD: shade(t.top, -0.2),
      eye: '#1d1418', white: '#f2eee8', iris: t.eyeColor, irisD: shade(t.eyeColor, -0.35),
      mouth: '#5e2424', lip: mix(t.skin, '#a8524e', 0.22), teeth: '#f6f1e8', tongue: '#b64a4c', gold: '#f2c14e',
    };
    const F = FACES[t.face] || FACES.oval;
    const bald = t.hairStyle === 'bald', longHair = t.hairStyle === 'long';
    const browC = bald ? shade(t.beardColor || t.skin, -0.55) : C.hairD;
    const shortSleeves = t.topStyle === 'polo';
    const head = (x, y) => {
      const dy = (y + 0.5 - CY) / RY, rx = F.rx * (dy > 0 ? 1 - F.k * dy * dy : 1);
      return Math.abs((x + 0.5 - CX) / rx) ** F.n + Math.abs(dy) ** F.n <= 1;
    };
    let chinY = CY; while (head(25, chinY + 1)) chinY++;

    // ------------------------------------------------ back hair
    if (longHair) {
      const back = or(ell(CX, CY - 1, F.rx + 3.2, RY + 2.2), and(rect(CX - 15, CY, CX + 14, 49), ell(CX, CY + 10, 15, 20)));
      fill(back, C.hairD, { tex: (x, y) => ((x * 3 + y) % 7 === 0 ? shade(C.hairD, -0.2) : null) });
    }

    // ------------------------------------------------ torso + clothes
    const torso = (x, y) => {
      if (y < 38) return false;
      const dx = Math.abs(x + 0.5 - CX), hw = 17 + Math.max(0, y - 46) * 0.2;
      if (dx > hw) return false;
      if (y < 45 && dx > 11) { const ex = (dx - 11) / (hw - 11), ey = (45 - (y + 0.5)) / 7; return ex * ex + ey * ey <= 1; }
      return true;
    };
    const stripes = t.stripes ? (x, y, col) => (x % 3 === 0 ? shade(col, -0.18) : null) : null;
    const folds = [[15, 47], [16, 48], [16, 49], [36, 47], [35, 48], [35, 49], [20, 57], [21, 58], [32, 56], [31, 57]];
    fill(torso, C.top, { tex: (x, y, col) => {
      if (col !== C.top) return null;
      if (folds.some(([fx, fy]) => fx === x && fy === y)) return shade(C.top, -0.14);
      if (x + 0.5 - CX > 8) return shade(stripes ? stripes(x, y, C.top) || C.top : C.top, -0.12);
      return stripes ? stripes(x, y, col) : null;
    } });

    // neck
    fill(rect(21, 29, 30, 41), C.skin);
    for (let x = 21; x <= 30; x++) { set(x, chinY + 1, C.skinDD); set(x, chinY + 2, C.skinD); }

    switch (t.topStyle) {
      case 'polo':
      case 'shirt': {
        const polo = t.topStyle === 'polo';
        fill(poly([[21, 37], [31, 37], [26, polo ? 42 : 43]]), C.skinD, { flat: true });       // open neck
        if (!polo) for (let y = 43; y < H; y++) set(26, y, shade(C.top, -0.22));              // placket
        else for (let y = 41; y < 49; y++) set(26, y, shade(C.top, -0.22));
        for (const by of polo ? [43, 46] : [46, 51, 56]) set(25, by, shade(C.top, 0.45));
        const collarL = polo ? [[19.5, 37], [26, 41.5], [20, 41.5]] : [[20.5, 36], [26, 42.5], [18.5, 43]];
        fill(poly(collarL), C.topL, { outline: true, tex: stripes });
        fill(poly(mpts(collarL)), C.topL, { outline: true, tex: stripes });
        if (polo) P(31, 46, 2, 2, shade(C.top, 0.4));                                         // logo
        break;
      }
      case 'sweater': {
        if (t.collar) {
          fill(poly([[21, 36], [26, 41], [21, 41]]), t.collar, { outline: true });
          fill(poly(mpts([[21, 36], [26, 41], [21, 41]])), t.collar, { outline: true });
        }
        const band = and(ell(CX, 38, 7.5, 4), not(ell(CX, 37.2, 5.2, 2.8)), rect(0, 37, W, 42));
        fill(band, shade(C.top, 0.1), { tex: (x, y, col) => (x % 2 ? shade(col, -0.15) : null) });
        break;
      }
      case 'blazer': {
        const shirt = t.shirt || '#f4f5f7';
        fill(poly([[20.5, 37], [31.5, 37], [26, 53]]), shirt);
        fill(poly([[22.5, 37], [29.5, 37], [26, 40.5]]), C.skinD, { flat: true });
        const lapel = [[19.5, 37], [25.5, 52], [23, 52], [16, 41]];
        fill(poly(lapel), C.topL, { outline: true });
        fill(poly(mpts(lapel)), C.topL, { outline: true });
        set(26, 55, shade(C.top, -0.5)); set(26, 56, shade(C.top, 0.3));
        break;
      }
      case 'top':
      default:
        fill(and(ell(CX, 37, 6.5, 5), rect(0, 36, W, 44)), C.skin);
        break;
    }
    if (t.necklace) {
      for (let x = 20; x <= 31; x++) { const y = Math.round(39 + ((x + 0.5 - CX) ** 2) / 14); set(x, y, C.gold); }
      P(25, 43, 2, 2, C.gold); set(25, 43, shade(C.gold, 0.4));
    }

    // ------------------------------------------------ head
    if (!longHair) {
      const ear = ell(14.6, 23.5, 2.3, 3.6);
      fill(ear, C.skin); fill(mx(ear), C.skin);
      P2(14, 23, 1, 2, C.skinDD);
    }
    const dxEdge = F.rx * 0.55;
    fill(head, C.skin, { tex: (x, y, col) => (col === C.skin && x + 0.5 - CX > dxEdge ? C.skinD : null) });
    if (t.earrings) { P2(14, 27, 1, 2, C.gold); }

    // beard
    if (t.beard !== 'none') {
      const ax = x => Math.abs(x + 0.5 - CX);
      let region;
      if (t.beard === 'full') region = or(and(head, (x, y) => y >= 26 || (ax(x) >= 8 && y >= 19)), ell(CX, chinY - 1, 9, 5.5));
      else region = and(head, (x, y) => y >= 28 || (ax(x) >= 9 && y >= 21));
      const moustache = rect(22, 28, 29, 29);
      const m = or(region, t.beard === 'stubble' ? () => false : moustache);
      if (t.beard === 'stubble') {
        const a = mix(C.skin, C.beard, 0.28), b = mix(C.skin, C.beard, 0.5);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (or(region, moustache)(x, y)) set(x, y, (x + y) % 2 ? a : b);
      } else {
        fill(m, C.beard, { tex: (x, y, col) => ((x * 7 + y * 3) % 5 === 0 ? shade(C.beard, 0.18) : (x + y * 2) % 4 === 0 ? shade(C.beard, -0.2) : null) });
      }
    }

    // ------------------------------------------------ face
    // brows: angled down toward the nose (a determined glare); lower still when shouting
    const bd = win ? 1 : 0;
    if (t.brows === 'thick') { P2(17, 18 + bd, 3, 1, browC); P2(17, 19 + bd, 5, 1, browC); P2(20, 20 + bd, 3, 1, browC); }
    else { P2(17, 19 + bd, 3, 1, browC); P2(20, 20 + bd, 3, 1, browC); }
    P(25, 20, 2, 1, C.skinD);                                                   // furrow
    // eyes (x 18..22 and mirrored)
    if (blink) { P2(18, 22, 5, 1, C.eye); }
    else {
      P2(18, 21, 5, 1, C.eye); P2(17, 22, 1, 1, C.eye);                         // heavy upper lid
      P2(18, 22, 1, 1, C.white); P2(22, 22, 1, 1, C.white);
      P2(19, 22, 3, 1, C.iris); P2(20, 22, 1, 1, C.eye);                        // iris + pupil
      P2(19, 23, 3, 1, C.irisD); P2(18, 23, 1, 1, C.skinD); P2(22, 23, 1, 1, C.skinD);
      P2(19, 22, 1, 1, shade(C.iris, 0.55));                                    // glint
    }
    P2(16, 25, 2, 1, C.skinD);                                                  // cheekbones
    // nose (light from the left: shadow on its right side)
    P(27, 23, 1, 3, C.skinD); P(24, 26, 1, 1, C.skinD); P(27, 26, 1, 1, C.skinD); P(25, 27, 2, 1, C.skinDD); P(25, 25, 1, 1, C.skinL);
    // mouth
    if (win) {
      P(22, 29, 8, 4, C.mouth); P(23, 29, 6, 1, C.teeth); P(23, 30, 6, 2, '#2b0f10'); P(24, 32, 4, 1, C.tongue);
      P(23, 33, 6, 1, C.lip);
    } else if (t.smile === 'teeth') {                                           // confident smirk
      P(23, 30, 5, 1, C.mouth); set(28, 29, C.mouth); P(24, 31, 3, 1, C.lip); set(25, 33, C.skinD); set(26, 33, C.skinD);
    } else {                                                                    // stern line
      P(23, 30, 6, 1, C.mouth); P(24, 31, 4, 1, C.lip); set(25, 33, C.skinD); set(26, 33, C.skinD);
    }

    // ------------------------------------------------ hair (front)
    if (bald) { P(19, 11, 4, 1, C.skinL); P(18, 12, 2, 1, C.skinL); }
    else drawHair();

    // glasses
    if (t.glasses) {
      const gc = t.glassesColor, round = t.glassesShape === 'round';
      for (const flip of [false, true]) {
        const X = x => (flip ? W - 1 - x : x);
        for (let x = 17; x <= 23; x++) { if (!round || (x > 17 && x < 23)) { set(X(x), 20, gc); set(X(x), 25, gc); } }
        for (let y = 21; y <= 24; y++) { set(X(16), y, gc); set(X(24), y, gc); }
        if (round) { set(X(17), 21, gc); set(X(23), 21, gc); set(X(17), 24, gc); set(X(23), 24, gc); }
        set(X(15), 21, gc); set(X(14), 21, gc);
        set(X(23), 24, round ? gc : shade(gc, 0.6));                            // lens glint
      }
      P(25, 21, 2, 1, gc);
    }

    // ------------------------------------------------ arms
    drawArms();

    // ------------------------------------------------ outline + pixels out
    const out = buf.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (buf[y * W + x]) continue;
      const near = (x > 0 && buf[y * W + x - 1]) || (x < W - 1 && buf[y * W + x + 1]) || (y > 0 && buf[(y - 1) * W + x]) || (y < H - 1 && buf[(y + 1) * W + x]);
      if (near) out[y * W + x] = OUTLINE;
    }
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    for (let i = 0; i < W * H; i++) if (out[i]) { g.fillStyle = out[i]; g.fillRect(i % W, (i / W) | 0, 1, 1); }
    return c;

    // ---------------------------------------------------------------- hair styles
    function drawHair() {
      const adx = x => Math.abs(x + 0.5 - CX);
      const scalp = ell(CX, CY - 1, F.rx + 1.6, RY + 1.4);
      const below = hl => (x, y) => y + 0.5 < hl(x);
      const capped = (base, side = 24) => x => Math.min(side, base(x));
      const tex = (x, y, col) => {
        if (col !== C.hair) return null;
        if ((x * 3 + Math.floor(y * 1.7)) % 8 === 0) return C.hairD;               // strands
        if (y >= 9 && y <= 11 && x < CX + 2 && (x + y) % 4 !== 0) return C.hairL;   // shine band
        return null;
      };
      let m;
      switch (t.hairStyle) {
        case 'swept': {
          const hl = capped(x => 15.5 + (x < CX ? Math.max(0, CX - x - 3) * 0.55 : -0.5) + Math.max(0, adx(x) - 7) * 1.3);
          m = and(scalp, below(hl));
          fill(m, C.hair, { tex: (x, y, col) => (col === C.hair && (x - y * 2) % 5 === 0 && y < 17 ? C.hairL : tex(x, y, col)) });
          return;
        }
        case 'quiff':
          m = or(and(scalp, below(capped(x => 15 + Math.max(0, adx(x) - 6) * 1.3))), ell(CX - 2, 9.5, 9, 4.8));
          fill(m, C.hair, { tex: (x, y, col) => (col === C.hair && y < 11 && (x + y) % 3 === 0 ? C.hairL : tex(x, y, col)) });
          return;
        case 'spiky': {
          const spikes = [];
          for (let i = 0; i < 6; i++) { const tx = 15.5 + i * 4.2, ty = 4.5 + (i % 2) * 1.5; spikes.push(poly([[tx - 3, 12], [tx, ty], [tx + 3, 12]])); }
          m = or(and(scalp, below(capped(x => 15.5 + Math.max(0, adx(x) - 6) * 1.3))), ...spikes);
          fill(m, C.hair, { tex });
          return;
        }
        case 'curly': {
          const big = ell(CX, CY - 2, F.rx + 3, RY + 2.4);
          const bumps = [];
          for (let a = Math.PI * 1.05; a <= Math.PI * 1.95; a += 0.22) bumps.push(ell(CX + Math.cos(a) * (F.rx + 2.5), CY - 2 + Math.sin(a) * (RY + 2), 2.6, 2.6));
          m = and(or(big, ...bumps), below(capped(x => 15 + Math.max(0, adx(x) - 7) * 1.5, 23)));
          fill(m, C.hair, { tex: (x, y, col) => (col !== C.hair ? null : (x * 3 + y * 5) % 7 === 0 ? C.hairD : (x * 5 + y * 3) % 11 === 0 ? C.hairL : null) });
          return;
        }
        case 'receding': {
          const hl = x => { const a = adx(x); return a < 2.5 ? 13.5 : a < 8 ? 11 : Math.min(24, 11 + (a - 8) * 3); };
          m = and(scalp, below(hl));
          fill(m, C.hair, { tex });
          P(20, 10, 2, 1, C.skinL);
          return;
        }
        case 'long': {
          const fringe = and(scalp, below(x => 13.5 + Math.min(adx(x), 6) * 0.5));
          const curtains = and(or(scalp, rect(0, CY, W, 47)), (x, y) => adx(x) >= 9 && adx(x) <= 14.5 && y >= 14 && y <= 47 - (adx(x) > 13 ? 2 : 0));
          fill(or(fringe, curtains), C.hair, { tex: (x, y, col) => (col !== C.hair ? null : x % 3 === 0 ? C.hairD : (x + y) % 7 === 0 ? C.hairL : null) });
          return;
        }
        case 'pixie': {
          const tufts = [];
          for (let i = 0; i < 4; i++) tufts.push(poly([[17 + i * 5, 11], [19 + i * 5 + (i % 2), 7 + (i % 2)], [22 + i * 5, 11]]));
          const fringe = (x, y) => y >= 14 && y < 17 + ((x * 7) % 4 < 2 ? 1 : 0) && adx(x) < 8 && x < CX + 3;
          m = or(and(scalp, below(capped(x => 15 + Math.max(0, adx(x) - 6) * 1.5))), ...tufts, fringe);
          fill(m, C.hair, { tex: (x, y, col) => (col === C.hair && (x * 2 + y) % 5 === 0 ? C.hairL : tex(x, y, col)) });
          return;
        }
        case 'short':
        default:
          m = and(scalp, below(capped(x => 15.5 + Math.max(0, adx(x) - 6) * 1.3)));
          fill(m, C.hair, { tex });
      }
    }

    // ---------------------------------------------------------------- arms per pose
    function drawArms() {
      const sleeve = C.top;
      const limb = (m, forearm) => fill(m, forearm && shortSleeves ? C.skin : sleeve, { outline: true, tex: stripes });
      const hand = m => fill(m, C.skin, { outline: true });
      const fist = (x, y) => {                       // clenched fist with knuckles
        hand(ell(x, y, 3.4, 3.1));
        P(Math.round(x - 2), Math.round(y - 1), 4, 1, C.skinD);
        set(Math.round(x - 1), Math.round(y), C.skinD); set(Math.round(x + 1), Math.round(y), C.skinD);
      };
      const upper = (x1, y1, side) => side ? limb(mx(cap(10, 44, x1, y1, 4.2))) : limb(cap(10, 44, x1, y1, 4.2));
      if (win) {
        const lift = frame === 1 ? 2 : 0;
        const raise = flip => {
          const X = x => (flip ? W - x : x);
          const m1 = cap(X(41), 44, X(46.5), 32, 4.1), m2 = cap(X(46.5), 32, X(45), 15 - lift, 3.6);
          limb(m1); limb(m2, true);
          fist(X(45), 12 - lift);
        };
        if (t.winPose === 'both') { raise(true); raise(false); return; }
        upper(9, 55, false); limb(cap(9, 55, 17, 46, 3.6), true); fist(17.5, 43.5);   // other fist clenched at the chest
        raise(false);
        return;
      }
      switch (t.stance) {
        case 'hips':
          for (const s of [false, true]) {
            const M = m => (s ? mx(m) : m);
            limb(M(cap(10, 44, 3.5, 52, 4))); limb(M(cap(3.5, 52, 11, 59, 3.6)), true);
          }
          break;
        case 'guard':
          upper(8, 55, false); upper(8, 55, true);
          limb(cap(8, 55, 17, 46, 3.6), true); limb(mx(cap(8, 55, 17, 46, 3.6)), true);
          fist(17.5, 43); fist(W - 17.5, 43);
          break;
        case 'thumbsup':
          limb(cap(10, 44, 8, 62, 4.2));
          upper(8, 55, true);
          limb(cap(W - 8, 55, 36, 47, 3.6), true);
          hand(cap(35.5, 41, 35.5, 37.5, 1.5));                                    // thumb
          fist(35.5, 44);
          break;
        case 'relaxed':
          limb(cap(10, 44, 8, 62, 4.2)); limb(mx(cap(10, 44, 8, 62, 4.2)));
          break;
        case 'crossed':
        default:
          upper(9, 55, false); upper(9, 55, true);
          limb(cap(9, 55, 40, 51, 3.8), true); hand(ell(41.5, 49.5, 2.8, 2.6));
          limb(cap(W - 9, 55, 12, 51, 3.8), true); hand(ell(10.5, 49.5, 2.8, 2.6));
          break;
      }
    }
  }

  function build(traits) {
    const t = Object.assign({}, DEFAULTS, traits);
    return {
      idle: render(t, 'idle', 0, false),
      blink: render(t, 'idle', 0, true),
      win: [render(t, 'win', 0, false), render(t, 'win', 1, false)],
      face: FACE_CROP,
    };
  }

  return { build, W, H, STANCES: ['crossed', 'hips', 'guard', 'thumbsup', 'relaxed'], WIN_POSES: ['fist', 'both'] };
})();
