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
  const W = 52, H = 60, CX = 26, CY = 22;
  const OUTLINE = '#120f16';
  const AK = window.AvatarKit;
  const { shade, mix } = AK.color;
  const DEFAULTS = Object.assign({}, AK.DEFAULTS, { stance: 'crossed', winPose: 'fist' });
  const FACES = {                                    // half width, half height, superellipse power, chin taper
    oval: { rx: 10.5, ry: 13, n: 2, k: 0.3 },
    long: { rx: 10, ry: 14, n: 2.1, k: 0.36 },
    round: { rx: 11.5, ry: 13, n: 2.1, k: 0.14 },
    full: { rx: 12.2, ry: 12.8, n: 2.4, k: 0.06 },
    square: { rx: 11, ry: 13, n: 2.8, k: 0.2 },
  };
  const BUILDS = {                                   // shoulder half-width, neck half-width
    slim: { sw: 15.5, nw: 4.5 }, average: { sw: 17, nw: 5 }, broad: { sw: 19, nw: 6 },
  };
  const FACE_CROP = [11, 4, 30];
  const HEAD_CROP = [8, 0, 36, 42];             // x, y, w, h of the head-only renders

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
  // pose: 'idle' | 'win'. mode: 'full' (the portrait) | 'head' | 'back' (head only, front or back
  // view, cropped to HEAD_CROP: the arena draws it on the sprite's body)
  function render(t, pose, frame, blink, mode = 'full') {
    const headOnly = mode !== 'full', back = mode === 'back';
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
    const F0 = FACES[t.face] || FACES.oval;
    const F = Object.assign({}, F0, { rx: F0.rx + (t.faceWidth || 0) * 0.8 });
    const RY = (F0.ry || 13) + (t.faceLength || 0) * 0.8;
    const B = BUILDS[t.build] || BUILDS.average;
    const age = t.age || 'mid';
    const bald = t.hairStyle === 'bald', longHair = t.hairStyle === 'long';
    const browC = t.browColor || (bald ? shade(t.beardColor || t.skin, -0.55) : C.hairD);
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

    // fabric patterns: vertical stripes or a small check
    const stripes = t.stripes ? (x, y, col) => (x % 3 === 0 ? shade(col, -0.18) : null)
      : t.pattern === 'check' ? (x, y, col) => (x % 4 === 0 || y % 4 === 0 ? shade(col, (x % 4 === 0 && y % 4 === 0) ? -0.26 : -0.13) : null)
      : null;
    // ------------------------------------------------ torso + clothes
    if (!headOnly) {
    const torso = (x, y) => {
      if (y < 38) return false;
      const dx = Math.abs(x + 0.5 - CX), hw = B.sw + Math.max(0, y - 46) * 0.2;
      if (dx > hw) return false;
      const inner = B.sw - 6;
      if (y < 45 && dx > inner) { const ex = (dx - inner) / (hw - inner), ey = (45 - (y + 0.5)) / 7; return ex * ex + ey * ey <= 1; }
      return true;
    };
    const folds = [[15, 47], [16, 48], [16, 49], [36, 47], [35, 48], [35, 49], [20, 57], [21, 58], [32, 56], [31, 57]];
    fill(torso, C.top, { tex: (x, y, col) => {
      if (col !== C.top) return null;
      if (folds.some(([fx, fy]) => fx === x && fy === y)) return shade(C.top, -0.14);
      if (x + 0.5 - CX > 8) return shade(stripes ? stripes(x, y, C.top) || C.top : C.top, -0.12);
      return stripes ? stripes(x, y, col) : null;
    } });

    // neck
    const n0 = Math.round(CX - B.nw), n1 = Math.round(CX + B.nw - 1);
    fill(rect(n0, 29, n1, 41), C.skin);
    for (let x = n0; x <= n1; x++) { set(x, chinY + 1, C.skinDD); set(x, chinY + 2, C.skinD); }
    if (age === 'senior') { set(n0 + 2, chinY + 4, C.skinD); set(n1 - 2, chinY + 4, C.skinD); }

    switch (t.topStyle) {
      case 'polo':
      case 'shirt': {
        const polo = t.topStyle === 'polo';
        const open = t.openCollar ? 3 : 0;                                                  // wide-open collar
        fill(poly([[21 - open / 2, 37], [31 + open / 2, 37], [26, (polo ? 42 : 43) + open]]), C.skinD, { flat: true });  // open neck
        if (t.undershirt) fill(and(poly([[21, 37], [31, 37], [26, 44 + open]]), rect(0, 40, W, H)), t.undershirt, { flat: true });
        if (!polo) for (let y = 43; y < H; y++) set(26, y, shade(C.top, -0.22));              // placket
        else for (let y = 41; y < 49; y++) set(26, y, shade(C.top, -0.22));
        for (const by of polo ? [43, 46] : [46, 51, 56]) set(25, by, shade(C.top, 0.45));
        const collarL = polo ? [[19.5, 37], [26, 41.5], [20, 41.5]]
          : open ? [[20, 36], [24, 45], [17.5, 44]] : [[20.5, 36], [26, 42.5], [18.5, 43]];
        fill(poly(collarL), C.topL, { outline: true, tex: stripes });
        fill(poly(mpts(collarL)), C.topL, { outline: true, tex: stripes });
        if (polo) P(31, 46, 2, 2, shade(C.top, 0.4));                                         // logo
        break;
      }
      case 'sweater': {
        if (t.collar) {                                       // shirt collar over the sweater neck
          const dots = t.collarPattern ? (x, y, col) => ((x + y * 2) % 3 === 0 ? shade(t.collar, 0.5) : null) : null;
          fill(poly([[20, 35.5], [26, 41], [19, 42]]), t.collar, { outline: true, tex: dots });
          fill(poly(mpts([[20, 35.5], [26, 41], [19, 42]])), t.collar, { outline: true, tex: dots });
        }
        const band = and(ell(CX, 38, 7.5, 4), not(ell(CX, 37.2, 5.2, 2.8)), rect(0, 37, W, 42));
        fill(band, shade(C.top, 0.1), { tex: (x, y, col) => (x % 2 ? shade(col, -0.15) : null) });
        break;
      }
      case 'blazer': {
        const shirt = t.shirt || '#f4f5f7';
        fill(poly([[20.5, 37], [31.5, 37], [26, 53]]), shirt);
        fill(poly([[22.5, 37], [29.5, 37], [26, 40.5]]), C.skinD, { flat: true });
        if (t.openCollar) {                                   // open shirt collar spread over the lapels
          fill(poly([[20, 36], [23.5, 44], [18, 42]]), shirt, { outline: true });
          fill(poly(mpts([[20, 36], [23.5, 44], [18, 42]])), shirt, { outline: true });
        }
        const lapel = [[19.5, 37], [25.5, 52], [23, 52], [16, 41]];
        fill(poly(lapel), C.topL, { outline: true, tex: stripes });
        fill(poly(mpts(lapel)), C.topL, { outline: true, tex: stripes });
        set(26, 55, shade(C.top, -0.5)); set(26, 56, shade(C.top, 0.3));
        break;
      }
      case 'vneck':
        fill(poly([[20, 36], [32, 36], [26, 47]]), C.skin);
        break;
      case 'top':
      default:
        fill(and(ell(CX, 37, 6.5, 5), rect(0, 36, W, 44)), C.skin);
        break;
    }
    if (t.necklace) {
      for (let x = 21; x <= 30; x++) { const y = Math.round(39 + ((x + 0.5 - CX) ** 2) / 10); set(x, y, C.gold); }
      const pc = t.pendant || C.gold;
      P(25, 42, 2, 2, pc); set(25, 42, shade(pc, 0.4));
    }

    }

    // ------------------------------------------------ head
    const earX = CX - F.rx - 0.9, bigEars = t.ears === 'big';
    if (!longHair) {
      const ear = ell(earX - (bigEars ? 0.5 : 0), 23.5, bigEars ? 2.9 : 2.3, bigEars ? 4.2 : 3.6);
      fill(ear, C.skin); fill(mx(ear), C.skin);
      P2(Math.round(earX - 0.5), 23, 1, 2, C.skinDD);
    }
    const dxEdge = F.rx * 0.55;
    fill(head, C.skin, { tex: (x, y, col) => (col === C.skin && x + 0.5 - CX > dxEdge ? C.skinD : null) });
    if (t.earrings) P2(Math.round(earX - 0.5), 27, 1, 2, t.earringColor || C.gold);
    if (!back) {
    // age lines and ruddy cheeks (drawn before hair and beard, which cover them where they overlap)
    if (age === 'senior') {
      P(22, 15, 3, 1, C.skinD); P(27, 15, 3, 1, C.skinD); P(23, 17, 6, 1, C.skinD);      // forehead
      P2(16, 21, 1, 1, C.skinD); P2(16, 23, 1, 1, C.skinD);                               // crow's feet
    }
    if (age !== 'young') { P2(21, 27, 1, 2, C.skinD); P2(20, 29, 1, 1, C.skinD); }        // smile folds
    if (t.ruddy) P2(17, 25, 3, 2, mix(C.skin, '#d45a50', 0.22));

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

    }

    // ------------------------------------------------ hair (front)
    if (bald) {
      P(19, 11, 4, 1, C.skinL); P(18, 12, 2, 1, C.skinL);
      if (t.rim && back) {
        const rc = t.rim === true ? C.hair : t.rim;
        for (let y = 17; y < H; y++) for (let x = 0; x < W; x++) if (head(x, y)) set(x, y, mix(C.skin, rc, (x + y) % 2 ? 0.3 : 0.48));
      } else if (t.rim) {                            // shaved head: stubble rim above the ears
        const rc = t.rim === true ? C.hair : t.rim;
        for (let y = 13; y <= 24; y++) for (let x = 0; x < W; x++) {
          if (!head(x, y) || Math.abs(x + 0.5 - CX) < F.rx - 2.6 + (y < 17 ? (17 - y) * 0.6 : 0)) continue;
          set(x, y, mix(C.skin, rc, (x + y) % 2 ? 0.3 : 0.48));
        }
      }
    }
    else drawHair();

    // glasses
    if (t.glasses && !back) {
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
    if (!headOnly) drawArms();
    else {                              // head only: trim anything hanging below the chin (long hair), rounded
      for (let y = chinY + 2; y < H; y++) for (let x = 0; x < W; x++) {
        const a = Math.abs(x + 0.5 - CX);
        if (y > chinY + 5 - (a > 12 ? 2 : a > 10 ? 1 : 0)) buf[y * W + x] = null;
      }
    }

    // ------------------------------------------------ outline + pixels out
    const out = buf.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (buf[y * W + x]) continue;
      const near = (x > 0 && buf[y * W + x - 1]) || (x < W - 1 && buf[y * W + x + 1]) || (y > 0 && buf[(y - 1) * W + x]) || (y < H - 1 && buf[(y + 1) * W + x]);
      if (near) out[y * W + x] = OUTLINE;
    }
    const [ox, oy, cw, ch] = headOnly ? HEAD_CROP : [0, 0, W, H];
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const g = c.getContext('2d');
    let top = ch;
    for (let y = oy; y < oy + ch; y++) for (let x = ox; x < ox + cw; x++) {
      const col = out[y * W + x];
      if (!col) continue;
      g.fillStyle = col; g.fillRect(x - ox, y - oy, 1, 1);
      top = Math.min(top, y - oy);
    }
    c.neckY = chinY + 1 - oy;           // where the chin meets the neck, in canvas rows
    c.top = top;                        // first opaque row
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
      // fade: short faded sides (dithered skin + hair); roots: darker colour near the scalp
      const fade = t.fade ?? ['sidepart', 'crop'].includes(t.hairStyle);
      const hfill = (mask, base, o) => {
        fill(mask, base, o);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          if (!mask(x, y)) continue;
          // faded: the sides from the front; the whole lower back of the head from behind
          if (fade && y >= 14 && (adx(x) > F.rx - 2.2 || (back && y >= 16))) set(x, y, mix(C.skin, C.hair, (x + y) % 2 ? 0.5 : 0.72));
          else if (t.roots && (y >= 13 || adx(x) > F.rx - 3) && (x + y * 2) % 3 !== 0) set(x, y, mix(C.hair, t.roots, 0.55));
        }
      };
      if (back && longHair) {                        // back of the head: one sheet of long hair
        hfill(or(ell(CX, CY - 1, F.rx + 1.8, RY + 1.6), and(rect(CX - 14.5, CY, CX + 13.5, H), ell(CX, CY + 10, 14.5, 22))), C.hair,
          { tex: (x, y, col) => (col !== C.hair ? null : x % 3 === 0 ? C.hairD : (x + y) % 7 === 0 ? C.hairL : null) });
        return;
      }
      if (back) {                                    // back of the head: hair down to the nape
        const nape = t.hairStyle === 'buzz' || fade ? 26 : 30;
        hfill(and(ell(CX, CY - 1, F.rx + 1.6, RY + 1.4), (x, y) => y < nape), C.hair, { tex: t.hairStyle === 'buzz' ? (x, y) => mix(C.skin, C.hair, (x + y) % 2 ? 0.62 : 0.8) : tex });
      }
      const part = t.part === 'right' ? 1 : -1;
      let m;
      switch (t.hairStyle) {
        case 'sidepart': {                           // undercut with a side part, swept over
          const px = CX + part * 4.5;
          const vol = ell(CX - part * 1.5, 10, F.rx - 0.5, 4.8);
          m = or(and(scalp, below(capped(x => 14.5 + Math.max(0, adx(x) - 6.5) * 1.4))), vol);
          hfill(m, C.hair, { tex: (x, y, col) => {
            if (col !== C.hair) return null;
            if (Math.round(px) === x && y >= 8 && y <= 13) return C.hairD;               // the part
            if ((x * part * -1 * 2 + y * 3) % 7 === 0) return C.hairD;                   // swept strands
            if (y >= 7 && y <= 9 && (x - CX) * part < 2 && (x + y) % 3 !== 0) return C.hairL;
            return null;
          } });
          return;
        }
        case 'crop': {                               // short textured crop, small spikes at the front
          const spikes = [];
          for (let i = 0; i < 6; i++) { const tx = 17 + i * 3.6; spikes.push(poly([[tx - 2.2, 11.5], [tx + 0.6, 6.5 + (i % 2)], [tx + 2.2, 11.5]])); }
          m = or(and(scalp, below(capped(x => 14.5 + Math.max(0, adx(x) - 6.5) * 1.4))), ...spikes);
          hfill(m, C.hair, { tex: (x, y, col) => (col === C.hair && (x * 5 + y * 3) % 7 === 0 ? C.hairL : tex(x, y, col)) });
          return;
        }
        case 'buzz': {                               // very short all over: scalp shows through
          m = and(scalp, below(capped(x => 14 + Math.max(0, adx(x) - 6) * 1.5)));
          hfill(m, C.hair, { flat: true, tex: (x, y) => mix(C.skin, C.hair, (x + y) % 2 ? 0.62 : 0.8) });
          return;
        }
        case 'slick': {                              // combed straight back, receding temples
          const hl = x => { const a = adx(x); return a < 2.5 ? 12.5 + a * 0.2 : a < 7.5 ? 11.2 : Math.min(24, 11.2 + (a - 7.5) * 2.6); };
          m = or(and(scalp, below(hl)), and(ell(CX, 9.5, F.rx, 4), below(hl)));
          hfill(m, C.hair, { tex: (x, y, col) => (col !== C.hair ? null : (Math.abs(x - CX) * 2 + y * 5) % 9 === 0 ? C.hairD : y <= 9 && (x + y) % 3 === 0 ? C.hairL : null) });
          return;
        }
        case 'swept': {
          const hl = capped(x => 15.5 + (x < CX ? Math.max(0, CX - x - 3) * 0.55 : -0.5) + Math.max(0, adx(x) - 7) * 1.3);
          m = and(scalp, below(hl));
          hfill(m, C.hair, { tex: (x, y, col) => (col === C.hair && (x - y * 2) % 5 === 0 && y < 17 ? C.hairL : tex(x, y, col)) });
          return;
        }
        case 'quiff':
          m = or(and(scalp, below(capped(x => 15 + Math.max(0, adx(x) - 6) * 1.3))), ell(CX - 2, 9.5, 9, 4.8));
          hfill(m, C.hair, { tex: (x, y, col) => (col === C.hair && y < 11 && (x + y) % 3 === 0 ? C.hairL : tex(x, y, col)) });
          return;
        case 'spiky': {
          const spikes = [];
          for (let i = 0; i < 6; i++) { const tx = 15.5 + i * 4.2, ty = 4.5 + (i % 2) * 1.5; spikes.push(poly([[tx - 3, 12], [tx, ty], [tx + 3, 12]])); }
          m = or(and(scalp, below(capped(x => 15.5 + Math.max(0, adx(x) - 6) * 1.3))), ...spikes);
          hfill(m, C.hair, { tex });
          return;
        }
        case 'curly': {
          const big = ell(CX, CY - 2, F.rx + 3, RY + 2.4);
          const bumps = [];
          for (let a = Math.PI * 1.05; a <= Math.PI * 1.95; a += 0.22) bumps.push(ell(CX + Math.cos(a) * (F.rx + 2.5), CY - 2 + Math.sin(a) * (RY + 2), 2.6, 2.6));
          m = and(or(big, ...bumps), below(capped(x => 15 + Math.max(0, adx(x) - 7) * 1.5, 23)));
          hfill(m, C.hair, { tex: (x, y, col) => (col !== C.hair ? null : (x * 3 + y * 5) % 7 === 0 ? C.hairD : (x * 5 + y * 3) % 11 === 0 ? C.hairL : null) });
          return;
        }
        case 'receding': {
          const hl = x => { const a = adx(x); return a < 2.5 ? 13.5 : a < 8 ? 11 : Math.min(24, 11 + (a - 8) * 3); };
          m = and(scalp, below(hl));
          hfill(m, C.hair, { tex });
          P(20, 10, 2, 1, C.skinL);
          return;
        }
        case 'long': {
          const fringe = and(scalp, below(x => 13.5 + Math.min(adx(x), 6) * 0.5));
          const curtains = and(or(scalp, rect(0, CY, W, 47)), (x, y) => adx(x) >= 9 && adx(x) <= 14.5 && y >= 14 && y <= 47 - (adx(x) > 13 ? 2 : 0));
          hfill(or(fringe, curtains), C.hair, { tex: (x, y, col) => (col !== C.hair ? null : x % 3 === 0 ? C.hairD : (x + y) % 7 === 0 ? C.hairL : null) });
          return;
        }
        case 'pixie': {
          const tufts = [];
          for (let i = 0; i < 4; i++) tufts.push(poly([[17 + i * 5, 11], [19 + i * 5 + (i % 2), 7 + (i % 2)], [22 + i * 5, 11]]));
          const fringe = (x, y) => y >= 14 && y < 17 + ((x * 7) % 4 < 2 ? 1 : 0) && adx(x) < 8 && x < CX + 3;
          m = or(and(scalp, below(capped(x => 15 + Math.max(0, adx(x) - 6) * 1.5))), ...tufts, fringe);
          hfill(m, C.hair, { tex: (x, y, col) => (col === C.hair && (x * 2 + y) % 5 === 0 ? C.hairL : tex(x, y, col)) });
          return;
        }
        case 'short':
        default:
          m = and(scalp, below(capped(x => 15.5 + Math.max(0, adx(x) - 6) * 1.3)));
          hfill(m, C.hair, { tex });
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
      // arena head: front, front blinking, back; neckY/top in their canvas rows
      head: (() => {
        const front = render(t, 'idle', 0, false, 'head');
        return { front, blink: render(t, 'idle', 0, true, 'head'), back: render(t, 'idle', 0, false, 'back'), neckY: front.neckY, top: front.top };
      })(),
    };
  }

  return { build, W, H, STANCES: ['crossed', 'hips', 'guard', 'thumbsup', 'relaxed'], WIN_POSES: ['fist', 'both'] };
})();
