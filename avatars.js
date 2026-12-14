'use strict';
// Procedural pixel-art avatars, built from a short list of traits (see colleagues/colleagues.js).
//
// Chibi proportions on a 20×24 pixel grid: a big 14×13 head (rows 1–13), body rows 14–19, legs 20–23.
// Frames: walk cycles (4 frames) for down/up/left/right, blink variants and a 2-frame cheer.
// Each frame gets a dark 1-px outline. Displayed at 2× in the arena.
window.AvatarKit = (() => {
  const SW = 20, SH = 24, PX = 1, PY = 3;           // grid + padding (top pad leaves room for tall hair)
  const CW = SW + PX * 2, CH = SH + PY + 1;          // canvas: 22 × 28
  const OUTLINE = '#1b1620';

  // ---------------------------------------------------------------- colour helpers
  const hex = c => {
    c = c.replace('#', '');
    if (c.length === 3) c = c.split('').map(x => x + x).join('');
    const n = parseInt(c, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const rgb = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const shade = (c, k) => rgb(hex(c).map(v => (k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return rgb(A.map((v, i) => v + (B[i] - v) * t)); };

  const DEFAULTS = {
    skin: '#ecbc9c', face: 'oval', brows: 'thin', eyeColor: '#4a3326', smile: 'teeth',
    hair: '#3b2a20', hairStyle: 'short', beard: 'none', beardColor: null,
    glasses: false, glassesShape: 'rect', glassesColor: '#26262e',
    top: '#5a7bb0', topStyle: 'shirt', collar: null, shirt: '#f4f5f7', stripes: false,
    pants: '#2b3348', earrings: false, necklace: false,
  };

  // Head outline per face shape: [firstCol, lastCol] for rows 1..13.
  const FACES = {
    oval:   [[5, 14], [4, 15], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [4, 15], [5, 14], [7, 12]],
    round:  [[5, 14], [4, 15], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [4, 15], [6, 13]],
    square: [[4, 15], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [3, 16], [4, 15], [5, 14]],
  };

  // ---------------------------------------------------------------- one frame
  // dir: 'down' | 'up' | 'left'   pose: 'walk' | 'cheer'
  function render(t, dir, pose, frame, blink, noHead) {   // noHead: body only (arena + portrait head)
    const c = document.createElement('canvas');
    c.width = CW; c.height = CH;
    const g = c.getContext('2d');
    const P = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x + PX, y + PY, w, h); };

    const C = {
      skin: t.skin, skinD: shade(t.skin, -0.14), skinDD: shade(t.skin, -0.28), skinL: shade(t.skin, 0.35),
      blush: mix(t.skin, '#e2626a', 0.28),
      hair: t.hair, hairD: shade(t.hair, -0.32), hairL: shade(t.hair, 0.25),
      beard: t.beardColor || t.hair,
      top: t.top, topD: shade(t.top, -0.22), topL: shade(t.top, 0.25),
      pants: t.pants, pantsD: shade(t.pants, -0.25), pantsL: shade(t.pants, 0.18),
      shoes: '#1d1b22', shoesL: '#3a3640',
      eye: '#1d1616', white: '#ffffff', mouth: '#7e2e2a', lip: '#b94a48', teeth: '#fbf6ee',
      gold: '#f2c14e',
    };
    C.beardD = shade(C.beard, -0.25); C.beardL = shade(C.beard, 0.2);
    const shape = FACES[t.face] || FACES.oval;
    const span = r => shape[r - 1];                       // head span for row r (1..13)
    const bald = t.hairStyle === 'bald';
    const walking = pose === 'walk';
    const u = walking && frame % 2 === 1 ? 1 : 0;         // body dips on stepping frames
    const shortSleeves = t.topStyle === 'polo';
    const hasMoustache = t.beard === 'short' || t.beard === 'full';
    const browC = bald ? shade(t.beardColor || t.skin, -0.5) : C.hairD;

    if (dir === 'left') drawSide(); else drawFrontBack(dir === 'up');
    outline(g);
    return c;

    // ------------------------------------------------ shared pieces
    function headFill() {
      for (let r = 1; r <= 13; r++) {
        const [a, b] = span(r);
        P(a, r + u, b - a + 1, 1, C.skin);
        P(b, r + u, 1, 1, C.skinD);                       // light from the left
      }
      const [a, b] = span(13);
      P(a, 13 + u, b - a + 1, 1, C.skinD);
    }

    // Beard / stubble pixels for the jaw (front: full width; side: cols up to the ear).
    function beardPixels(maxCol) {
      const px = [];
      const add = (x, y) => { if (x <= maxCol) px.push([x, y]); };
      const b = t.beard;
      for (let r = 10; r <= 13; r++) {
        const [a, e] = span(r);
        for (let x = a; x <= e; x++) {
          let on;
          if (r === 10) on = x <= a + 1 || x >= e - 1;
          else if (r === 11) on = x <= a + 2 || x >= e - 2;
          else on = true;
          if (on) add(x, r);
        }
      }
      if (b === 'full') {
        for (let r = 6; r <= 9; r++) { const [a, e] = span(r); add(a, r); add(e, r); }
        for (let x = 6; x <= 13; x++) add(x, 14);
        for (let x = 8; x <= 11; x++) add(x, 15);
      }
      return px;
    }
    function drawBeard(maxCol, moustache) {
      if (t.beard === 'none') return;
      const pts = beardPixels(maxCol);
      if (t.beard === 'stubble') {
        const a = mix(C.skin, C.beard, 0.3), b = mix(C.skin, C.beard, 0.55);
        for (const [x, y] of pts) P(x, y + u, 1, 1, (x + y) % 2 ? a : b);
        for (const [x, y] of moustache) P(x, y + u, 1, 1, (x + y) % 2 ? a : b);
        return;
      }
      for (const [x, y] of pts) P(x, y + u, 1, 1, (x * 7 + y * 3) % 5 === 0 ? C.beardL : (x + y) % 4 === 0 ? C.beardD : C.beard);
      for (const [x, y] of moustache) P(x, y + u, 1, 1, C.beard);
    }

    // 2×2 narrowed eye: a heavy upper lid over iris + white. side: 'L' / 'R' (front view, iris on
    // the inner side so they stare straight out) or 'S' (side view, iris toward the nose).
    function eye(x, y, side) {
      if (blink) { P(x, y + 1, 2, 1, C.eye); return; }
      P(x, y, 2, 1, C.eye);
      const irisLeft = side !== 'L';
      P(x, y + 1, 1, 1, irisLeft ? t.eyeColor : C.white);
      P(x + 1, y + 1, 1, 1, irisLeft ? C.white : t.eyeColor);
      if (pose === 'cheer') P(irisLeft ? x : x + 1, y + 1, 1, 1, C.eye);   // pupils pinned: battle cry
    }

    // ------------------------------------------------ front & back
    function drawFrontBack(back) {
      drawLegsFront(back);
      drawTorsoFront(back);
      drawArmsFront();
      if (noHead) return;

      // neck shadow + head
      P(8, 13 + u, 4, 1, C.skinDD);
      headFill();
      // ears
      if (t.hairStyle !== 'long') {
        P(2, 6 + u, 1, 3, C.skinD); P(17, 6 + u, 1, 3, C.skinD);
        if (!back) { P(2, 7 + u, 1, 1, C.skinDD); P(17, 7 + u, 1, 1, C.skinDD); }
      }
      if (t.earrings) { P(2, 9 + u, 1, 1, C.gold); P(17, 9 + u, 1, 1, C.gold); }

      if (back) { drawHairBack(); return; }

      // brows: angled down toward the nose for a determined glare
      if (t.brows === 'thick') { P(5, 5 + u, 3, 1, browC); P(6, 6 + u, 3, 1, browC); P(12, 5 + u, 3, 1, browC); P(11, 6 + u, 3, 1, browC); }
      else { P(5, 5 + u, 2, 1, browC); P(7, 6 + u, 2, 1, browC); P(13, 5 + u, 2, 1, browC); P(11, 6 + u, 2, 1, browC); }
      P(9, 6 + u, 2, 1, C.skinD);                                   // furrow between the brows
      // eyes, nose, cheekbone shadows
      eye(6, 7 + u, 'L'); eye(12, 7 + u, 'R');
      P(9, 9 + u, 1, 1, C.skinD); P(10, 9 + u, 1, 1, C.skinDD);
      if (t.beard !== 'full' && t.beard !== 'short') { P(5, 10 + u, 1, 1, C.skinD); P(14, 10 + u, 1, 1, C.skinD); }

      drawBeard(19, hasMoustache ? [[7, 10], [8, 10], [9, 10], [10, 10], [11, 10], [12, 10]] : []);

      // mouth: battle cry, confident smirk ('teeth' trait) or a stern line
      if (pose === 'cheer') { P(8, 11 + u, 4, 2, C.mouth); P(8, 11 + u, 4, 1, C.teeth); P(9, 12 + u, 2, 1, C.lip); }
      else if (t.smile === 'teeth') { P(8, 12 + u, 3, 1, C.mouth); P(11, 11 + u, 1, 1, C.mouth); }
      else { P(8, 12 + u, 4, 1, C.mouth); }

      // glasses
      if (t.glasses) {
        const gc = t.glassesColor, round = t.glassesShape === 'round';
        for (const x0 of [5, 11]) {
          P(x0 + (round ? 1 : 0), 6 + u, round ? 2 : 4, 1, gc); P(x0 + (round ? 1 : 0), 9 + u, round ? 2 : 4, 1, gc);
          P(x0, 7 + u, 1, 2, gc); P(x0 + 3, 7 + u, 1, 2, gc);
        }
        P(9, 7 + u, 2, 1, gc); P(3, 7 + u, 2, 1, gc); P(15, 7 + u, 2, 1, gc);
      }
      drawHairFront();
    }

    function drawLegsFront(back) {
      const lift = walking ? (frame === 1 ? 'L' : frame === 3 ? 'R' : null) : null;
      const leg = (x, up, shoeX) => {
        const bottom = up ? 22 : 23;
        P(x, 20, 2, bottom - 20, C.pants); P(x + 1, 20, 1, bottom - 20, C.pantsD);
        P(shoeX, bottom, 3, 1, C.shoes); P(shoeX + (back ? 1 : 0), bottom, 1, 1, C.shoesL);
      };
      leg(7, lift === 'L', back ? 7 : 6);
      leg(11, lift === 'R', back ? 10 : 11);
      P(7, 20, 6, 1, C.pants);                              // hips
    }

    function drawTorsoFront(back) {
      const y0 = 14 + u;
      P(5, y0, 10, 6, C.top); P(14, y0, 1, 6, C.topD); P(5, y0, 1, 6, C.topL);
      if (t.stripes) for (let x = 6; x < 14; x += 2) P(x, y0 + 1, 1, 5, C.topD);
      if (back) { P(7, y0, 6, 1, C.topD); if (t.topStyle === 'shirt') P(5, y0 + 5, 10, 1, '#2a2420'); return; }
      switch (t.topStyle) {
        case 'shirt':
          P(7, y0, 2, 1, C.topL); P(11, y0, 2, 1, C.topL); P(8, y0 + 1, 1, 1, C.topL); P(11, y0 + 1, 1, 1, C.topL);
          P(9, y0, 2, 1, C.skin); P(9, y0 + 1, 2, 1, C.skinD);
          P(10, y0 + 2, 1, 1, C.topD); P(10, y0 + 4, 1, 1, C.topD);
          P(5, y0 + 5, 10, 1, '#2a2420'); P(9, y0 + 5, 2, 1, '#b8a070');           // belt + buckle
          break;
        case 'polo':
          P(7, y0, 2, 2, C.topL); P(11, y0, 2, 2, C.topL); P(9, y0, 2, 1, C.skin);
          P(9, y0 + 1, 2, 2, C.topD); P(10, y0 + 1, 1, 1, C.topL);
          P(12, y0 + 3, 1, 1, C.topL);                                              // little logo
          break;
        case 'sweater':
          P(8, y0, 4, 1, t.collar || C.topD);
          if (t.collar) { P(7, y0, 1, 1, t.collar); P(12, y0, 1, 1, t.collar); P(9, y0, 2, 1, C.skin); }
          P(5, y0 + 5, 10, 1, C.topD); for (let x = 6; x < 14; x += 2) P(x, y0 + 5, 1, 1, C.top);
          break;
        case 'blazer':
          P(9, y0, 2, 4, t.shirt); P(9, y0, 2, 1, C.skin);
          P(8, y0, 1, 3, C.topL); P(11, y0, 1, 3, C.topL); P(7, y0, 1, 1, C.topL); P(12, y0, 1, 1, C.topL);
          P(9, y0 + 4, 2, 2, C.topD); P(10, y0 + 4, 1, 1, '#c9b27a');               // button
          P(6, y0 + 2, 2, 1, C.topD);                                               // pocket
          break;
        default: // plain top with scoop neck
          P(8, y0, 4, 1, C.skin); P(9, y0 + 1, 2, 1, C.skin); P(7, y0, 1, 1, C.topD); P(12, y0, 1, 1, C.topD);
      }
      if (t.necklace) { P(8, y0 + 1, 1, 1, C.gold); P(11, y0 + 1, 1, 1, C.gold); P(9, y0 + 2, 2, 1, C.gold); }
    }

    function drawArmsFront() {
      if (pose === 'cheer') {                                     // victory: one fist punched skyward
        const lift = frame === 1 ? 1 : 0;
        P(18, 9 - lift, 1, 5, C.top); P(15, 13, 3, 2, C.top);
        P(18, 6 - lift, 2, 3, C.skin); P(19, 7 - lift, 1, 1, C.skinD);   // clenched fist
        P(4, 14, 1, 5, C.top); P(4, 19, 1, 1, C.skin);                   // other arm braced at the side
        return;
      }
      const swingL = walking && frame === 3 ? -1 : 0, swingR = walking && frame === 1 ? -1 : 0;
      for (const [x, s] of [[4, swingL], [15, swingR]]) {
        const yy = 14 + u + s, sleeve = x === 15 ? C.topD : C.top;
        if (shortSleeves) { P(x, yy, 1, 2, sleeve); P(x, yy + 2, 1, 3, C.skin); }
        else { P(x, yy, 1, 5, sleeve); if (t.topStyle === 'blazer') P(x, yy + 4, 1, 1, t.shirt); }
        P(x, yy + 5, 1, 1, C.skin);
      }
    }

    function drawHairFront() {
      const H = (x, y, w, h, col = C.hair) => P(x, y + u, w, h, col);
      const cap = () => { H(5, 0, 10, 1); H(4, 1, 12, 1); H(3, 2, 14, 2); H(3, 4, 2, 1); H(15, 4, 2, 1); H(3, 5, 1, 2); H(16, 5, 1, 2); };
      switch (t.hairStyle) {
        case 'bald':
          H(6, 2, 2, 1, C.skinL); H(5, 3, 1, 1, C.skinL); H(8, 1, 1, 1, C.skinL);
          return;
        case 'receding':
          H(6, 0, 8, 1); H(4, 1, 12, 1); H(3, 2, 3, 1); H(14, 2, 3, 1); H(3, 3, 2, 2); H(15, 3, 2, 2); H(3, 5, 1, 2); H(16, 5, 1, 2);
          H(7, 0, 5, 1, C.hairL); H(6, 1, 1, 1, C.hairD); H(9, 1, 1, 1, C.hairD); H(12, 1, 1, 1, C.hairD);
          return;
        case 'long':
          cap(); H(9, 0, 2, 3, C.hairD);                                           // centre part
          H(3, 4, 4, 1); H(13, 4, 4, 1); H(3, 5, 2, 1); H(15, 5, 2, 1);
          H(1, 3, 3, 16); H(16, 3, 3, 16); H(2, 19, 2, 1); H(16, 19, 2, 1);
          H(2, 5, 1, 13, C.hairL); H(17, 5, 1, 13, C.hairD); H(1, 10, 1, 6, C.hairD); H(18, 8, 1, 6, C.hairL);
          H(6, 1, 2, 1, C.hairL); H(12, 1, 2, 1, C.hairL);
          return;
        case 'pixie':
          cap();
          H(4, -1, 1, 1); H(6, -1, 2, 1); H(9, -2, 1, 2); H(11, -1, 2, 1); H(14, -1, 1, 1); H(6, -2, 1, 1); H(12, -2, 1, 1);
          H(5, 4, 4, 1); H(10, 4, 1, 1); H(13, 4, 2, 1); H(5, 5, 2, 1);
          for (const [x, y] of [[5, 0], [7, 1], [9, 0], [11, 1], [13, 0], [6, -1], [12, -1], [8, 2], [14, 2], [5, 2]]) H(x, y, 1, 1, C.hairL);
          for (const [x, y] of [[6, 3], [10, 3], [13, 3], [4, 4], [15, 4]]) H(x, y, 1, 1, C.hairD);
          return;
      }
      cap();
      switch (t.hairStyle) {
        case 'short':
          H(5, 4, 10, 1); H(6, 5, 1, 1, C.hairD); H(13, 5, 1, 1, C.hairD);
          H(6, 1, 4, 1, C.hairL); H(5, 2, 2, 1, C.hairL);
          for (const x of [7, 10, 12]) H(x, 4, 1, 1, C.hairD);
          break;
        case 'swept':
          H(5, 4, 7, 1); H(5, 5, 3, 1); H(12, 4, 1, 1, C.hairD);
          H(6, 0, 1, 3, C.hairD);                                                  // side parting
          H(7, 1, 6, 1, C.hairL); H(9, 2, 5, 1, C.hairL); H(14, 3, 2, 1, C.hairD);
          break;
        case 'quiff':
          H(6, -1, 8, 1); H(8, -2, 5, 1); H(5, 4, 2, 1); H(13, 4, 2, 1);
          H(8, -2, 3, 1, C.hairL); H(7, -1, 4, 1, C.hairL); H(10, 0, 3, 1, C.hairL);
          H(6, 3, 8, 1, C.hairD);
          break;
        case 'spiky':
          for (const x of [4, 6, 8, 10, 12, 14]) H(x, -1, 1, 1);
          H(7, -2, 1, 1); H(11, -2, 1, 1);
          H(5, 4, 2, 1); H(8, 4, 2, 1); H(11, 4, 2, 1); H(14, 4, 1, 1); H(6, 5, 1, 1); H(12, 5, 1, 1);
          for (const x of [6, 10, 14]) H(x, 0, 1, 1, C.hairL);
          for (const x of [7, 11]) H(x, 3, 1, 1, C.hairD);
          break;
        case 'curly':
          H(4, -1, 3, 1); H(8, -1, 4, 1); H(13, -1, 3, 1); H(2, 1, 1, 5); H(17, 1, 1, 5); H(3, 0, 1, 1); H(16, 0, 1, 1);
          H(5, 4, 3, 1); H(9, 4, 3, 1); H(13, 4, 2, 1); H(6, 5, 1, 1); H(10, 5, 1, 1);
          for (let y = -1; y <= 4; y++) for (let x = 3; x <= 16; x++) {
            if ((x * 3 + y * 5) % 7 === 0) H(x, y, 1, 1, C.hairD);
            else if ((x * 5 + y * 3) % 11 === 0) H(x, y, 1, 1, C.hairL);
          }
          break;
      }
    }

    function drawHairBack() {
      const H = (x, y, w, h, col = C.hair) => P(x, y + u, w, h, col);
      if (bald) {
        H(7, 2, 3, 1, C.skinL); H(6, 3, 1, 1, C.skinL); H(8, 12, 4, 1, C.skinD);
        if (t.beard === 'full') { H(3, 9, 1, 3, C.beard); H(16, 9, 1, 3, C.beard); }
        return;
      }
      if (t.hairStyle === 'long') {
        H(5, 0, 10, 1); H(4, 1, 12, 1); H(3, 2, 14, 8); H(1, 3, 18, 16); H(2, 19, 16, 1);
        H(9, 0, 2, 5, C.hairD);
        for (const x of [4, 8, 12, 16]) H(x, 6, 1, 12, C.hairD);
        for (const x of [6, 10, 14]) H(x, 4, 1, 12, C.hairL);
        return;
      }
      H(5, 0, 10, 1); H(4, 1, 12, 1); H(3, 2, 14, 9); H(4, 11, 12, 1); H(6, 12, 8, 1, C.hairD);
      H(6, 2, 4, 1, C.hairL); H(5, 3, 2, 1, C.hairL);
      H(4, 9, 12, 1, C.hairD);
      if (t.hairStyle === 'receding') { H(7, 0, 5, 1, C.hairL); H(4, 6, 12, 1, C.hairD); }
      if (t.hairStyle === 'quiff') { H(6, -1, 8, 1); H(8, -2, 5, 1); }
      if (t.hairStyle === 'spiky' || t.hairStyle === 'pixie') { for (const x of [4, 6, 8, 10, 12, 14]) H(x, -1, 1, 1); H(9, -2, 1, 1); }
      if (t.hairStyle === 'curly') {
        H(2, 1, 1, 7); H(17, 1, 1, 7); H(4, -1, 12, 1);
        for (let y = -1; y <= 11; y++) for (let x = 3; x <= 16; x++) if ((x * 3 + y * 5) % 7 === 0) H(x, y, 1, 1, C.hairD);
      }
    }

    // ------------------------------------------------ side (facing left; right is mirrored)
    function drawSide() {
      // legs
      if (walking && (frame === 1 || frame === 3)) {
        const [fc, bc] = frame === 1 ? [C.pants, C.pantsD] : [C.pantsD, C.pants];
        P(11, 20, 2, 2, bc); P(12, 22, 2, 1, bc); P(12, 23, 3, 1, C.shoes);
        P(7, 20, 2, 2, fc); P(6, 22, 2, 1, fc); P(5, 23, 3, 1, C.shoes); P(5, 23, 1, 1, C.shoesL);
        P(8, 20, 4, 1, C.pants);
      } else {
        P(8, 20, 4, 3, C.pants); P(10, 20, 1, 3, C.pantsD); P(7, 23, 6, 1, C.shoes); P(7, 23, 1, 1, C.shoesL);
      }
      // torso
      const y0 = 14 + u;
      P(6, y0, 8, 6, C.top); P(13, y0, 1, 6, C.topD);
      if (t.stripes) for (let x = 7; x < 13; x += 2) P(x, y0 + 1, 1, 5, C.topD);
      if (t.topStyle === 'blazer') { P(6, y0, 2, 4, t.shirt); P(8, y0, 1, 3, C.topL); }
      else if (t.topStyle === 'sweater' && t.collar) { P(6, y0, 3, 1, t.collar); P(6, y0 + 5, 8, 1, C.topD); }
      else if (t.topStyle === 'shirt') { P(6, y0, 3, 1, C.topL); P(6, y0 + 5, 8, 1, '#2a2420'); }
      else if (t.topStyle === 'polo') P(6, y0, 3, 2, C.topL);
      else if (t.topStyle === 'top') P(6, y0, 2, 1, C.skin);
      if (t.necklace) P(6, y0 + 1, 2, 1, C.gold);
      // arm swings with the stride
      const ax = walking ? (frame === 1 ? 8 : frame === 3 ? 10 : 9) : 9;
      const hx = walking ? (frame === 1 ? 7 : frame === 3 ? 11 : 9) : 9;
      if (shortSleeves) { P(ax, y0, 2, 2, C.topD); P(ax, y0 + 2, 2, 2, C.skin); }
      else P(ax, y0, 2, 4, C.topD);
      P(hx, y0 + 4, 2, 1, C.skin);

      if (noHead) return;
      // head
      P(9, 13 + u, 3, 1, C.skinDD);
      headFill();
      P(2, 8 + u, 1, 2, C.skin); P(3, 9 + u, 1, 1, C.skinD);          // nose
      P(9, 6 + u, 2, 4, C.skinD); P(10, 7 + u, 1, 2, C.skinDD);      // ear
      if (t.earrings) P(9, 10 + u, 1, 1, C.gold);

      if (t.brows === 'thick') { P(3, 6 + u, 2, 1, browC); P(4, 5 + u, 3, 1, browC); }
      else { P(3, 6 + u, 1, 1, browC); P(4, 5 + u, 2, 1, browC); }
      eye(4, 7 + u, 'S');
      if (t.beard !== 'full' && t.beard !== 'short') P(6, 10 + u, 1, 1, C.skinD);

      drawBeard(10, hasMoustache ? [[3, 10], [4, 10], [5, 10]] : []);

      if (pose === 'cheer') { P(3, 11 + u, 2, 2, C.mouth); P(3, 11 + u, 2, 1, C.teeth); }
      else if (t.smile === 'teeth') { P(4, 12 + u, 1, 1, C.skinDD); P(5, 11 + u, 1, 1, C.skinDD); }
      else { P(4, 12 + u, 2, 1, C.skinDD); }

      if (t.glasses) {
        const gc = t.glassesColor, round = t.glassesShape === 'round';
        P(3 + (round ? 1 : 0), 6 + u, round ? 2 : 4, 1, gc); P(3 + (round ? 1 : 0), 9 + u, round ? 2 : 4, 1, gc);
        P(3, 7 + u, 1, 2, gc); P(6, 7 + u, 1, 2, gc); P(7, 7 + u, 3, 1, gc);
      }

      // hair
      const H = (x, y, w, h, col = C.hair) => P(x, y + u, w, h, col);
      if (bald) { H(7, 2, 4, 1, C.skinL); H(6, 3, 1, 1, C.skinL); return; }
      if (t.hairStyle === 'receding') {
        H(6, 0, 9, 1); H(5, 1, 11, 1); H(8, 2, 9, 3); H(11, 5, 6, 6); H(9, 4, 2, 2); H(12, 11, 4, 1, C.hairD);
        H(7, 0, 6, 1, C.hairL); H(10, 2, 5, 1, C.hairD); H(12, 7, 4, 1, C.hairD);
        return;
      }
      if (t.hairStyle === 'long') {
        H(5, 0, 10, 1); H(4, 1, 12, 1); H(3, 2, 14, 2); H(3, 4, 3, 1); H(8, 4, 10, 2); H(11, 6, 8, 14); H(12, 20, 6, 1);
        H(12, 6, 1, 13, C.hairL); H(15, 7, 1, 12, C.hairD); H(18, 9, 1, 9, C.hairD); H(6, 1, 4, 1, C.hairL);
        return;
      }
      H(5, 0, 10, 1); H(4, 1, 12, 1); H(3, 2, 14, 2); H(8, 4, 9, 2); H(11, 6, 6, 5); H(12, 11, 4, 1, C.hairD);
      H(8, 6, 1, 2);                                                         // sideburn
      H(6, 1, 5, 1, C.hairL); H(12, 8, 4, 1, C.hairD);
      switch (t.hairStyle) {
        case 'short': H(3, 4, 3, 1); H(4, 3, 1, 1, C.hairD); break;
        case 'swept': H(3, 4, 4, 1); H(3, 5, 2, 1); H(5, 2, 6, 1, C.hairL); break;
        case 'quiff': H(2, -1, 8, 1); H(3, -2, 5, 1); H(2, 0, 3, 1); H(3, -2, 3, 1, C.hairL); H(3, -1, 4, 1, C.hairL); H(3, 4, 2, 1); break;
        case 'spiky': for (const x of [4, 7, 10, 13]) H(x, -1, 1, 1); H(3, 4, 2, 1); H(5, 4, 1, 1); H(6, 0, 1, 1, C.hairL); break;
        case 'pixie':
          for (const x of [3, 6, 9, 12]) H(x, -1, 2, 1); H(5, -2, 1, 1); H(10, -2, 1, 1);
          H(3, 4, 3, 1); H(3, 5, 1, 1);
          for (const [x, y] of [[4, 0], [7, 1], [10, 0], [13, 2], [6, 3]]) H(x, y, 1, 1, C.hairL);
          break;
        case 'curly':
          H(3, -1, 11, 1); H(2, 0, 1, 3); H(17, 2, 1, 8); H(3, 4, 3, 1);
          for (let y = -1; y <= 10; y++) for (let x = 3; x <= 17; x++) if ((x * 3 + y * 5) % 7 === 0 && (y < 4 || x > 10)) H(x, y, 1, 1, C.hairD);
          break;
      }
    }
  }

  // Dark 1-px outline around every opaque pixel.
  function outline(g) {
    const img = g.getImageData(0, 0, CW, CH), d = img.data;
    const solid = i => d[i * 4 + 3] > 0;
    const [r, gg, b] = hex(OUTLINE);
    const mark = [];
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const i = y * CW + x;
      if (solid(i)) continue;
      if ((x > 0 && solid(i - 1)) || (x < CW - 1 && solid(i + 1)) || (y > 0 && solid(i - CW)) || (y < CH - 1 && solid(i + CW))) mark.push(i);
    }
    for (const i of mark) { d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = 255; }
    g.putImageData(img, 0, 0);
  }

  function mirror(src) {
    const c = document.createElement('canvas');
    c.width = CW; c.height = CH;
    const g = c.getContext('2d');
    g.translate(CW, 0); g.scale(-1, 1); g.drawImage(src, 0, 0);
    return c;
  }

  // Build every frame for one character.
  // Portrait-only hairstyles / face shapes (portraits.js) mapped to the nearest sprite version.
  const SPRITE_HAIR = { sidepart: 'quiff', crop: 'spiky', buzz: 'short', slick: 'receding' };
  const SPRITE_FACE = { long: 'oval', full: 'round' };
  function build(traits) {
    const t = Object.assign({}, DEFAULTS, traits);
    t.hairStyle = SPRITE_HAIR[t.hairStyle] || t.hairStyle;
    t.face = SPRITE_FACE[t.face] || t.face;
    if (t.topStyle === 'vneck') t.topStyle = 'top';
    if (t.pattern === 'check') t.stripes = true;
    const walk = (dir, noHead) => [0, 1, 2, 3].map(f => render(t, dir, 'walk', f, false, noHead));
    const leftBody = walk('left', true);
    const left = walk('left');
    const blinkLeft = render(t, 'left', 'walk', 0, true);
    return {
      down: walk('down'), up: walk('up'), left, right: left.map(mirror),
      // headless walk frames: the arena puts the detailed portrait head (portraits.js) on top
      body: { down: walk('down', true), up: walk('up', true), left: leftBody, right: leftBody.map(mirror) },
      blink: { down: render(t, 'down', 'walk', 0, true), up: null, left: blinkLeft, right: mirror(blinkLeft) },
      cheer: [render(t, 'down', 'cheer', 0, false), render(t, 'down', 'cheer', 1, false)],
    };
  }

  return { build, W: CW, H: CH, DEFAULTS, color: { hex, rgb, shade, mix } };
})();
