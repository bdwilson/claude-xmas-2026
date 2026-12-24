// Carol Street: the street, the tram and the bells. The music lives in music.js.
{
  const M = Music, ROWS = M.ROWS, $ = id => document.getElementById(id);
  const cv = $('street'), g = cv.getContext('2d'), TAU = Math.PI * 2;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const hash = (a, b = 0) => { let x = Math.imul(a + 101, 374761393) ^ Math.imul(b + 57, 668265263); x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

  // ---- state ----
  let tune, undo = [], houses = [], snow, ring = new Map(), stars = new Map();
  let playing = false, pos = 0, cam = -3, drag = null, holdCam = 0, hover = null, cursor = null, flash = 0;
  let VW = 800, VH = 600, W = 34, H = 30, G = 500, SHOP = 40; // sizes in CSS pixels
  const flakes = Array.from({ length: 150 }, (_, i) => ({ x: hash(i, 1), y: hash(i, 2), z: .35 + hash(i, 3) * .65 }));
  let puffs = [];
  const carols = M.carols();

  // ---- sound: a music box over a soft piano ----
  let ac, out, t0 = 0, p0 = 0, next = 0;
  const stepDur = () => 30 / tune.bpm;
  const wake = () => {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ac = new AC();
      out = ac.createGain(); out.gain.value = .5;
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14;
      const len = ac.sampleRate * 2.6 | 0, ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
      const hall = ac.createConvolver(), wet = ac.createGain(); hall.buffer = ir; wet.gain.value = .32;
      out.connect(comp); out.connect(hall).connect(wet).connect(comp); comp.connect(ac.destination);
    }
    return ac.resume();
  };
  const tone = (midi, at, vol, dur, parts) => {
    const f = 440 * 2 ** ((midi - 69) / 12);
    for (const [mult, amp, life] of parts) {
      if (f * mult > 15000) continue;
      const o = ac.createOscillator(), e = ac.createGain(), end = at + dur * life;
      o.frequency.value = f * mult;
      e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(vol * amp, at + .004); e.gain.exponentialRampToValueAtTime(.0001, end);
      o.connect(e).connect(out); o.start(at); o.stop(end + .02);
    }
  };
  const BELL = [[1, 1, 1], [2, .35, .6], [3.01, .16, .4], [5.4, .1, .16]], FELT = [[1, 1, 1], [2, .28, .6], [3, .08, .35]];
  const bell = (row, v, at) => tone(M.pitch(tune, row, v) + 12, at, .26, 1.9, BELL);
  const chord = (n, at) => M.chord(tune, n).forEach((m, i) => tone(m, at + i * .018, i ? .085 : .17, i ? 1.5 : 2.2, FELT));
  const now = () => playing ? p0 + (ac.currentTime - t0) / stepDur() : pos;
  const schedule = () => {
    if (!playing) return;
    for (const until = now() + .14 / stepDur(); next < until; next++) {
      const at = Math.max(ac.currentTime, t0 + (next - p0) * stepDur()), c = M.mod(next, tune.cols);
      for (let r = 0; r < ROWS; r++) { const v = tune.cells[c * ROWS + r]; if (v) bell(r, v, at); }
      if (c % tune.seg === 0) chord(tune.lamps[c / tune.seg], at);
    }
  };
  setInterval(schedule, 25);
  let seen = 0; // last step the eyes have caught up with
  const rebase = p => { pos = p; if (ac) t0 = ac.currentTime + .06; p0 = p; next = Math.ceil(p - 1e-6); seen = next - 1; };
  const setPlay = async on => {
    if (on === playing) return;
    if (on) {
      try { await wake(); } catch { say('This browser would not start its sound.'); return; }
      rebase(pos); playing = true; holdCam = 0;
    } else { pos = now(); playing = false; }
    $('play').textContent = playing ? 'Stop' : 'Play';
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPlay(false); });

  // ---- the street ----
  const roofs = [ // height along the roof, 0 to 1
    t => 1 - Math.abs(2 * t - 1),
    t => Math.min(1, Math.floor((1 - Math.abs(2 * t - 1)) * 4.99 + .6) / 4),
    t => { const u = 1 - Math.abs(2 * t - 1); return u < .55 ? .55 * (u / .55) ** 2 : .55 + .45 * Math.sqrt(1 - ((1 - u) / .45) ** 2); },
    t => Math.min(.62, (1 - Math.abs(2 * t - 1)) * 2.2),
    t => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * .8,
  ];
  const walls = ['#9e3b38', '#c48432', '#b9626b', '#5f8570', '#5e8ca0', '#cdb88c', '#8a4a3a', '#456b80'];
  const roofCols = ['#4b2f35', '#2f4148', '#5a3a30'];
  const topRow = s => { let top = 2; for (let c = s * tune.seg; c < (s + 1) * tune.seg; c++) for (let r = ROWS - 1; r > top; r--) if (tune.cells[c * ROWS + r]) top = r; return top; };
  const build = rise => {
    const salt = [...tune.name].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);
    let last = -1;
    houses = tune.lamps.map((_, s) => {
      let k = Math.floor(hash(s, salt) * walls.length); if (k === last) k = (k + 3) % walls.length; last = k;
      const floors = topRow(s) + 1;
      return { floors, h: rise && !calm.matches ? -s % 12 * .5 : floors, wall: walls[k], roof: Math.floor(hash(s, salt + 1) * roofs.length), tile: roofCols[Math.floor(hash(s, salt + 2) * 3)], shop: Math.floor(hash(s, salt + 3) * 4), chimney: .24 + .5 * hash(s, salt + 4) };
    });
    if (houses.length > 1 && houses[0].wall === houses.at(-1).wall) houses[0].wall = walls[(walls.indexOf(houses[0].wall) + 1) % walls.length];
    snow = Float32Array.from({ length: tune.cols }, (_, c) => 5 + hash(c, 9) * 3);
  };
  const show = (t, { rise = true, keep = false } = {}) => {
    if (playing) setPlay(false);
    tune = t; ring.clear(); stars.clear(); undo = keep ? undo : []; cursor = hover = null;
    rebase(0); cam = calm.matches ? -2 : -7; holdCam = 0;
    build(rise); label();
  };
  const label = () => {
    $('name').textContent = tune.name; $('about').textContent = tune.about;
    $('speed').value = tune.bpm; $('undo').disabled = !undo.length;
    const i = [...$('carol').options].findIndex(o => o.textContent === tune.name);
    $('carol').selectedIndex = Math.max(0, i); // the first entry is a prompt, for tunes not in the book
  };
  let sayTimer;
  const say = (s, ms = 2600) => { $('say').textContent = s; clearTimeout(sayTimer); sayTimer = setTimeout(() => { $('say').textContent = ''; }, ms); };
  const save = () => { try { localStorage.setItem('carol-street', M.encode(tune)); } catch { /* private window */ } };

  const edit = fn => {
    undo.push({ cells: tune.cells.slice(), lamps: tune.lamps.slice() }); if (undo.length > 200) undo.shift();
    fn(); houses.forEach((h, s) => { h.floors = topRow(s) + 1; });
    $('undo').disabled = false; save();
  };
  const light = async (c, r) => {
    const i = c * ROWS + r, brush = document.querySelector('[name=glass]:checked').value | 0;
    edit(() => { tune.cells[i] = tune.cells[i] === brush ? 0 : brush; });
    const v = tune.cells[i];
    say(v ? `${M.noteName(M.pitch(tune, r, v))}, ${v === 2 ? 'stained glass' : 'lit'}` : 'Lights out');
    if (v) { ring.set(i, performance.now()); try { await wake(); bell(r, v, ac.currentTime); } catch { /* silent */ } }
  };
  const turnLamp = async s => {
    const order = tune.minor ? [1, 4, 5, 6, 7, 3, 0] : [1, 4, 5, 6, 2, 3, 0];
    edit(() => { tune.lamps[s] = order[(order.indexOf(tune.lamps[s]) + 1) % order.length]; });
    const n = tune.lamps[s]; say(n ? `Lamp plays ${M.chordName(tune, n)}` : 'Lamp is off');
    try { await wake(); chord(n, ac.currentTime); } catch { /* silent */ }
  };

  // ---- drawing ----
  const sprite = (size, stops) => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), q = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); stops.forEach(([o, k]) => q.addColorStop(o, k)); x.fillStyle = q; x.fillRect(0, 0, size, size); return c; };
  const glow = sprite(128, [[0, 'rgba(255,214,120,.95)'], [.3, 'rgba(255,190,90,.4)'], [1, 'rgba(255,180,80,0)']]);
  const rose = sprite(128, [[0, 'rgba(255,150,180,.95)'], [.3, 'rgba(240,90,130,.4)'], [1, 'rgba(240,90,130,0)']]);
  const halo = (img, x, y, r, a) => { g.globalAlpha = a; g.drawImage(img, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
  const X = step => (step - cam) * W, rowY = r => G - SHOP - (r + .5) * H;
  const poly = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = fill; g.fill(); };
  let sky;

  const size = () => {
    const b = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    VW = Math.max(200, b.width); VH = Math.max(200, b.height);
    cv.width = VW * d; cv.height = VH * d; g.setTransform(d, 0, 0, d, 0, 0);
    const pave = clamp(VH * .15, 58, 110);
    G = VH - pave; H = clamp(G / 18, 15, 38); W = H * 1.12; SHOP = H * 1.45;
    sky = g.createLinearGradient(0, 0, 0, G); sky.addColorStop(0, '#0c3440'); sky.addColorStop(.55, '#2c6b70'); sky.addColorStop(1, '#eeb49a');
    if (calm.matches || !playing) dirty = true;
  };
  let dirty = true;

  const drawSky = time => {
    g.fillStyle = sky; g.fillRect(0, 0, VW, VH);
    const mx = VW * .84, my = VH * .15, mr = clamp(VH * .06, 22, 46);
    halo(glow, mx, my, mr * 4, .3);
    g.fillStyle = '#fbeed0'; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
    g.fillStyle = '#ead7b2'; for (const [a, b, r] of [[-.35, -.2, .2], [.25, .3, .26], [.3, -.4, .12]]) { g.beginPath(); g.arc(mx + a * mr, my + b * mr, r * mr, 0, TAU); g.fill(); }
    g.fillStyle = '#d9ecea'; for (let i = 0; i < 60; i++) { g.globalAlpha = .25 + .3 * hash(i, 5); g.fillRect(hash(i, 6) * VW, hash(i, 7) * G * .5, 1.6, 1.6); }
    g.globalAlpha = 1;
    // Every note the tram has rung stays in the sky, so the whole tune becomes a constellation.
    const list = [...stars.entries()].sort((a, b) => a[0] - b[0]);
    const at = k => [VW * .04 + (Math.floor(k / ROWS) + .5) / tune.cols * VW * .92, G * (.36 - (k % ROWS) / ROWS * .3)];
    g.strokeStyle = 'rgba(255,240,205,.4)'; g.lineWidth = 1; g.beginPath();
    let pk = null; for (const [k] of list) { const c = Math.floor(k / ROWS); if (pk !== null && c === Math.floor(pk / ROWS)) continue; const [x, y] = at(k); if (pk !== null) g.lineTo(x, y); else g.moveTo(x, y); pk = k; }
    g.stroke();
    for (const [k, born] of list) { const [x, y] = at(k), a = Math.exp(-(time - born) / 700); if (a > .03) halo(glow, x, y, 6 + 18 * a, a); g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(x, y, 1.9 + a * 2, 0, TAU); g.fill(); }
    // two ranges of hills with pines, slower than the street
    for (const [k, col, base, amp, snowy] of [[.12, '#8fa9a2', 3.6, 1.6, 0], [.3, '#3f6f70', 2.1, 1.1, 1]]) {
      const off = cam * W * k, y = x => G - H * (base + amp * Math.sin((x + off) / 190) + amp * .5 * Math.sin((x + off) / 83 + 2));
      g.fillStyle = col; g.beginPath(); g.moveTo(0, G); for (let x = 0; x <= VW + 12; x += 12) g.lineTo(x, y(x)); g.lineTo(VW, G); g.fill();
      if (snowy) for (let i = Math.floor(off / 34) - 1; i < (off + VW) / 34 + 1; i++) {
        const x = i * 34 + hash(i, 21) * 24 - off, s = H * (.9 + hash(i, 22) * 1.1), b = y(x) + 4;
        for (let j = 0; j < 3; j++) { const w = s * (.42 - j * .1), top = b - s * (.55 + j * .32); poly([[x - w, b - s * j * .3], [x, top], [x + w, b - s * j * .3]], '#285458'); poly([[x - w * .45, top + (b - s * j * .3 - top) * .45], [x, top], [x + w * .45, top + (b - s * j * .3 - top) * .45], [x, top + (b - s * j * .3 - top) * .32]], '#d7e6e4'); }
      }
    }
  };

  const guest = (kind, x, y, w, h, up) => { // whoever lives there, in silhouette
    g.fillStyle = '#5b2f22'; const b = y + h / 2, s = w, j = up * h * .12;
    g.beginPath();
    if (kind === 0) { g.ellipse(x, b - s * .2 - j, s * .22, s * .24, 0, 0, TAU); g.moveTo(x + s * .15, b - s * .5 - j); g.arc(x, b - s * .5 - j, s * .15, 0, TAU); g.moveTo(x - s * .15, b - s * .5 - j); g.lineTo(x - s * .12, b - s * .76 - j); g.lineTo(x, b - s * .6 - j); g.lineTo(x + s * .12, b - s * .76 - j); g.lineTo(x + s * .15, b - s * .5 - j); }
    else if (kind === 1) { g.arc(x, b - s * .62 - j, s * .16, 0, TAU); g.moveTo(x + s * .3, b); g.ellipse(x, b, s * .3, s * .44 + j, 0, 0, Math.PI, true); }
    else if (kind === 2) { for (let k = 0; k < 3; k++) { g.moveTo(x - s * (.34 - k * .08), b - s * k * .24); g.lineTo(x, b - s * (.5 + k * .22)); g.lineTo(x + s * (.34 - k * .08), b - s * k * .24); } }
    else if (kind === 3) { g.rect(x - s * .05, b - s * .4, s * .1, s * .4); }
    g.fill();
    if (kind === 3) { g.fillStyle = '#fffbe6'; g.beginPath(); g.ellipse(x, b - s * .52, s * .07, s * (.13 + up * .08), 0, 0, TAU); g.fill(); }
  };

  const drawWindow = (x, y, v, a, seed) => {
    const w = W * .56, h = H * .68, l = x - w / 2, t = y - h / 2;
    const pane = () => { g.beginPath(); g.moveTo(l, t + h); g.lineTo(l, t + w * .3); g.quadraticCurveTo(x, t - w * .22, l + w, t + w * .3); g.lineTo(l + w, t + h); g.closePath(); };
    if (!v) { pane(); g.fillStyle = 'rgba(14,36,44,.6)'; g.fill(); }
    else {
      halo(v === 2 ? rose : glow, x, y, W * (.8 + a * 1.5), .35 + a * .65);
      pane(); g.fillStyle = v === 2 ? '#e2476b' : a > .3 ? '#fff0b8' : '#ffc94d'; g.fill();
      if (v === 2) { g.fillStyle = '#35b0a5'; g.fillRect(l, y, w / 2, h / 2); g.fillStyle = '#f5b13d'; g.fillRect(x, y, w / 2, h / 2); }
      else guest(Math.floor(hash(seed, 31) * 6), x, y, w, h, a);
    }
    g.strokeStyle = v ? 'rgba(80,38,26,.75)' : 'rgba(255,255,255,.17)'; g.lineWidth = Math.max(1, W * .035);
    pane(); g.moveTo(x, t + w * .05); g.lineTo(x, t + h); g.moveTo(l, y); g.lineTo(l + w, y); g.stroke();
    g.fillStyle = '#eaf3f2'; g.fillRect(l - 2, t + h, w + 4, Math.max(2, H * .08));
  };

  const drawHouse = (s, x, time) => {
    const h = houses[s], w = tune.seg * W, l = x + 2, r = x + w - 2, hh = Math.max(0, h.h), top = G - SHOP - hh * H - H * .18, rh = H * 1.55, f = roofs[h.roof];
    if (h.h <= 0) return;
    const c0 = s * tune.seg, n = 32, ys = [], sn = [];
    for (let i = 0; i <= n; i++) { ys.push(top - f(i / n) * rh); const p = clamp(i / n * tune.seg - .5, 0, tune.seg - 1), a = Math.floor(p), b = Math.min(tune.seg - 1, a + 1); sn.push((snow[c0 + a] * (1 - p + a) + snow[c0 + b] * (p - a)) * H / 30); }
    // chimney, then roof, then its snow
    const cx = l + (r - l) * h.chimney, cy = top - f(h.chimney) * rh;
    g.fillStyle = h.tile; g.fillRect(cx - H * .22, cy - H * .5, H * .44, H * .9); g.fillStyle = '#eaf3f2'; g.fillRect(cx - H * .27, cy - H * .62, H * .54, H * .16);
    if (!calm.matches) for (let k = 0; k < 4; k++) { const a = (time / 4200 + k / 4 + h.chimney) % 1; g.globalAlpha = (1 - a) * .22; g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + Math.sin(a * 5 + s) * H * .25 + a * H * .7, cy - H * (.7 + a * 1.8), H * (.12 + a * .3), 0, TAU); g.fill(); g.globalAlpha = 1; }
    const px = i => l - 3 + (r - l + 6) * i / n;
    poly([[l - 3, top + 3], ...ys.map((y, i) => [px(i), y]), [r + 3, top + 3]], h.roof === 1 || h.roof === 2 ? h.wall : h.tile);
    poly([...ys.map((y, i) => [px(i), y - sn[i]]), ...ys.map((y, i) => [px(i), y + 2 + Math.sin(i * 1.7) * 1.5]).reverse()], '#f3f8f7');
    // wall, shaded away from the moon
    g.fillStyle = h.wall; g.fillRect(l, top, r - l, G - top);
    g.fillStyle = 'rgba(12,34,44,.2)'; g.fillRect(l, top, (r - l) * .09, G - top); g.fillRect(l, top, r - l, H * .1);
    // windows
    for (let c = 0; c < tune.seg; c++) for (let q = 0; q < Math.min(ROWS, Math.floor(hh + .01)); q++) {
      const i = (c0 + c) * ROWS + q, rung = ring.get(i), a = Math.max(rung ? Math.exp(-(time - rung) / 420) : 0, flash * .8);
      drawWindow(x + (c + .5) * W, rowY(q), tune.cells[i], a, i);
    }
    // ground floor: a shop and its door
    const st = G - SHOP; g.fillStyle = '#eaf3f2'; g.fillRect(l, st - 2, r - l, 4);
    g.fillStyle = '#2b2b30'; g.fillRect(l + W * .25, st + SHOP * .3, r - l - W * 1.35, SHOP * .55);
    g.fillStyle = '#f0b45a'; g.fillRect(l + W * .25 + 3, st + SHOP * .3 + 3, r - l - W * 1.35 - 6, SHOP * .55 - 6);
    g.fillStyle = '#7b4a2c'; for (let k = 0, m = (r - l - W * 1.6) / (H * .42); k < m - .6; k++) { const bx = l + W * .42 + k * H * .42, by = st + SHOP * .85 - 3; g.beginPath(); if (h.shop === 0) g.arc(bx + H * .14, by - H * .14, H * .14, 0, TAU); else if (h.shop === 1) g.rect(bx, by - H * (.2 + .18 * hash(k, s)), H * .28, H * .4); else if (h.shop === 2) { g.moveTo(bx, by); g.lineTo(bx + H * .15, by - H * .42); g.lineTo(bx + H * .3, by); } else g.ellipse(bx + H * .15, by - H * .1, H * .17, H * .1, 0, 0, TAU); g.save(); g.clip(); g.fillRect(bx - H, by - H * .5, H * 2, H * .5); g.restore(); }
    const aw = (r - l - W * 1.15) / 6; for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#f3f1e6' : ['#b7282f', '#2d6e5c', '#1f5679', '#a8502a'][h.shop]; const ax = l + W * .15 + k * aw; g.beginPath(); g.moveTo(ax, st + SHOP * .12); g.lineTo(ax + aw, st + SHOP * .12); g.lineTo(ax + aw, st + SHOP * .36); g.arc(ax + aw / 2, st + SHOP * .36, aw / 2, 0, Math.PI); g.closePath(); g.fill(); }
    const dx = r - W * .92; g.fillStyle = '#3a2622'; g.fillRect(dx, st + SHOP * .18, W * .68, SHOP * .82); g.fillStyle = '#ffc94d'; g.fillRect(dx + W * .14, st + SHOP * .28, W * .4, SHOP * .2);
    g.strokeStyle = '#4d8a55'; g.lineWidth = H * .09; g.beginPath(); g.arc(dx + W * .34, st + SHOP * .66, H * .17, 0, TAU); g.stroke();
  };

  const drawLamp = (s, x, time) => {
    const on = tune.lamps[s], y = G + (VH - G) * .16, top = G - SHOP * .62, since = ring.get(-1 - s), a = since ? Math.exp(-(time - since) / 600) : 0;
    g.strokeStyle = '#16282d'; g.lineWidth = Math.max(2, H * .1); g.beginPath(); g.moveTo(x, y); g.lineTo(x, top); g.stroke();
    if (on) halo(glow, x, top - H * .1, H * (1.1 + a * 1.4), .6 + a * .4);
    poly([[x - H * .2, top - H * .34], [x + H * .2, top - H * .34], [x + H * .13, top + H * .08], [x - H * .13, top + H * .08]], on ? '#ffe9a8' : '#48636a');
    poly([[x - H * .27, top - H * .32], [x, top - H * .56], [x + H * .27, top - H * .32]], '#eaf3f2');
    const name = M.chordName(tune, on); g.font = `700 13px 'Alegreya Sans', sans-serif`; const tw = Math.max(20, g.measureText(name).width + 9);
    g.fillStyle = '#14507a'; g.fillRect(x - tw / 2, y - 8, tw, 17); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, x, y + 1);
  };

  const drawTram = (x, time) => {
    const y = G + (VH - G) * .62, w = H * 5.4, h = H * 1.75, l = x - w / 2, t = y - h - H * .16, bob = playing && !calm.matches ? Math.sin(time / 90) * .7 : 0;
    const beam = g.createLinearGradient(0, t, 0, G - H * 16); beam.addColorStop(0, 'rgba(255,240,190,.30)'); beam.addColorStop(1, 'rgba(255,240,190,0)');
    poly([[x - W * .25, t], [x + W * .25, t], [x + W * .62, G - H * 16], [x - W * .62, G - H * 16]], beam);
    g.save(); g.translate(0, bob);
    g.fillStyle = 'rgba(24,60,70,.35)'; g.beginPath(); g.ellipse(x, y + H * .12, w * .54, H * .16, 0, 0, TAU); g.fill();
    const cone = g.createLinearGradient(l + w, 0, l + w + H * 4, 0); cone.addColorStop(0, 'rgba(255,232,160,.7)'); cone.addColorStop(1, 'rgba(255,232,160,0)');
    poly([[l + w, y - h * .34], [l + w + H * 4, y - h * .1], [l + w + H * 4, y + H * .45], [l + w, y - h * .2]], cone);
    g.fillStyle = '#23262b'; for (const k of [.2, .32, .68, .8]) { g.beginPath(); g.arc(l + w * k, y - H * .05, H * .22, 0, TAU); g.fill(); }
    g.fillStyle = '#b9222b'; g.beginPath(); g.roundRect(l, t, w, h, H * .3); g.fill();
    g.fillStyle = '#f5ead0'; g.fillRect(l + 2, t + h * .16, w - 4, h * .46);
    for (let k = 0; k < 7; k++) { const ww = w / 7.6, wx = l + w * .045 + k * w * .131; g.fillStyle = '#ffcf63'; g.fillRect(wx, t + h * .2, ww * .84, h * .38); if (k !== 3) { g.fillStyle = '#5b2f22'; g.beginPath(); g.arc(wx + ww * .42, t + h * .4 , H * .13, 0, TAU); g.fill(); g.fillRect(wx + ww * .42 - H * .19, t + h * .48, H * .38, h * .1); if (k % 2) { g.fillStyle = '#d8333c'; poly([[wx + ww * .42 - H * .14, t + h * .36], [wx + ww * .5, t + h * .21], [wx + ww * .42 + H * .14, t + h * .36]], '#d8333c'); } } }
    g.fillStyle = '#8f1820'; g.fillRect(l + 2, t + h * .84, w - 4, h * .07);
    g.fillStyle = '#fff'; g.font = `800 ${H * .5}px 'Alegreya Sans', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('26', x, t + h * .74);
    g.fillStyle = '#f3f8f7'; g.beginPath(); g.roundRect(l + 4, t - H * .16, w - 8, H * .24, H * .12); g.fill();
    g.fillStyle = '#fff4c4'; g.beginPath(); g.arc(l + w - H * .1, y - h * .27, H * .14, 0, TAU); g.fill();
    g.strokeStyle = '#23262b'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, t - H * .14); g.lineTo(x, t - H * .55); g.stroke();
    halo(glow, x, t - H * .75, H * .9, .8); g.fillStyle = '#ffd75e'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, q = H * (k % 2 ? .13 : .3); g.lineTo(x + Math.cos(a) * q, t - H * .75 + Math.sin(a) * q); } g.fill();
    g.restore();
  };

  const draw = time => {
    drawSky(time);
    const first = Math.floor(cam / tune.seg) - 1, last = Math.ceil((cam + VW / W) / tune.seg) + 1, N = houses.length;
    g.fillStyle = '#d5e4e5'; g.fillRect(0, G, VW, VH - G);
    for (let s = first; s <= last; s++) drawHouse(M.mod(s, N), X(s * tune.seg), time);
    g.fillStyle = '#eef5f4'; g.beginPath(); g.moveTo(0, G + 8); for (let x = 0; x <= VW + 20; x += 20) g.lineTo(x, G - 2 - 3 * Math.sin((x + cam * W) / 47)); g.lineTo(VW, G + 8); g.fill();
    const ry = G + (VH - G) * .62; g.fillStyle = '#b4cccf'; g.fillRect(0, ry - 7, VW, 18); g.fillStyle = '#56757b'; g.fillRect(0, ry - 5, VW, 2.5); g.fillRect(0, ry + 7, VW, 2.5);
    const at = cursor || hover;
    if (at) { const x = X(at.c + .5), y = rowY(at.r); g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash(tune.cells[M.mod(at.c, tune.cols) * ROWS + at.r] ? [] : [4, 3]); g.strokeRect(x - W * .38, y - H * .44, W * .76, H * .88); g.setLineDash([]); }
    for (let s = first; s <= last; s++) drawLamp(M.mod(s, N), X(s * tune.seg), time);
    drawTram(X(pos + .5), time);
    g.fillStyle = '#f6fbfa'; for (const p of puffs) { g.globalAlpha = clamp(p.life, 0, 1); g.beginPath(); g.arc((p.x - cam) * W, p.y, p.r, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    if (!calm.matches) for (const f of flakes) { g.globalAlpha = .35 + f.z * .55; g.beginPath(); g.arc(M.mod(f.x * VW - cam * W * f.z * .6 + Math.sin(time / 1300 + f.y * 40) * 10, VW), f.y * VH, .7 + f.z * 1.9, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  };

  // A rung window lights up, joins the sky, and shakes some snow off its roof.
  const strike = (step, time) => {
    const c = M.mod(step, tune.cols), s = Math.floor(c / tune.seg); let any = false;
    for (let r = 0; r < ROWS; r++) if (tune.cells[c * ROWS + r]) { ring.set(c * ROWS + r, time); stars.set(c * ROWS + r, time); any = true; }
    if (c % tune.seg === 0 && tune.lamps[s]) ring.set(-1 - s, time);
    if (any && snow[c] > 3) {
      snow[c] -= 3.2;
      if (!calm.matches) for (let k = 0; k < 7; k++) puffs.push({ x: step + Math.random(), y: rowY(houses[s].h) - H * .8 * Math.random(), vx: Math.random() - .5, vy: Math.random() * 30, r: 1.2 + Math.random() * 2.6, life: 1.4 });
    }
    if (c === tune.cols - 1) flash = 1; // the whole street applauds
  };

  let prev = performance.now();
  const frame = time => {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (time - prev) / 1000); prev = time;
    if (playing) { pos = Math.max(p0, now()); while (seen < Math.floor(pos)) strike(++seen, time); }
    flash = Math.max(0, flash - dt * .9);
    for (const h of houses) h.h += h.h < 0 ? Math.min(-h.h + .01, dt * 9) : (h.floors - h.h) * (calm.matches ? 1 : 1 - Math.exp(-dt * 5)), Math.abs(h.floors - h.h) < .02 && (h.h = h.floors);
    for (let i = 0; i < snow.length; i++) if (snow[i] < 11) snow[i] += dt * .35;
    puffs = puffs.filter(p => { p.vy += 240 * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.life -= dt; return p.life > 0 && p.y < G + 6; });
    for (const f of flakes) { f.y += dt * (.03 + f.z * .07); if (f.y > 1) f.y -= 1; }
    if (!drag && time > holdCam) {
      const span = VW / W, want = pos - span * .4;
      if (calm.matches) { if (pos < cam + 1 || pos > cam + span - 3) cam = pos - 2; }
      else if (playing || holdCam === 0) cam += (want - cam) * (1 - Math.exp(-dt * 3.2));
    }
    draw(time);
  };

  // ---- hands ----
  const where = e => { const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; return { x, y, step: cam + x / W }; };
  const target = p => {
    const lamp = Math.round(p.step / tune.seg);
    if (p.y > G - SHOP * 1.05 && p.y < G + (VH - G) * .16 + 14 && Math.abs(p.step - lamp * tune.seg) * W < Math.max(16, W * .45)) return { lamp: M.mod(lamp, houses.length) };
    const r = Math.floor((G - SHOP - p.y) / H);
    if (p.y < G - SHOP && r < ROWS) return { c: Math.floor(p.step), r };
    return p.y > G ? { street: p.step } : {};
  };
  cv.addEventListener('pointerdown', e => { if (e.button) return; drag = { ...where(e), cam, moved: false }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    const p = where(e);
    if (drag) { if (Math.abs(p.x - drag.x) > 7) drag.moved = true; if (drag.moved) { cam = drag.cam - (p.x - drag.x) / W; hover = null; } }
    else { const q = target(p); hover = q.r >= 0 && e.pointerType === 'mouse' ? q : null; cursor = null; }
  });
  cv.addEventListener('pointerup', e => {
    const d = drag; drag = null; if (!d) return;
    holdCam = performance.now() + (playing ? 2500 : 1e12);
    if (d.moved) return;
    if (playing) holdCam = 0;
    const q = target(where(e));
    if (q.r >= 0) light(M.mod(q.c, tune.cols), q.r); else if (q.lamp >= 0) turnLamp(q.lamp); else if (q.street !== undefined) { rebase(Math.floor(q.street)); holdCam = 0; }
  });
  cv.addEventListener('pointercancel', () => { drag = null; });
  cv.addEventListener('pointerleave', () => { hover = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); cam += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / W * (e.deltaMode ? 16 : 1); holdCam = performance.now() + (playing ? 2500 : 1e12); }, { passive: false });
  cv.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (d) {
      cursor = cursor ? { c: cursor.c + d[0], r: clamp(cursor.r + d[1], 0, ROWS - 1) } : { c: Math.floor(pos), r: 3 };
      const span = VW / W; if (cursor.c < cam + 1 || cursor.c > cam + span - 2) { cam = cursor.c - span / 2; holdCam = performance.now() + 1e12; }
      const c = M.mod(cursor.c, tune.cols), v = tune.cells[c * ROWS + cursor.r];
      say(`House ${Math.floor(c / tune.seg) + 1}, column ${c % tune.seg + 1}, ${M.noteName(M.pitch(tune, cursor.r, v || 1))}, ${v ? 'lit' : 'dark'}`);
    } else if (e.key === 'Enter' && cursor) light(M.mod(cursor.c, tune.cols), cursor.r);
    else if (e.key === 'l' && cursor) turnLamp(Math.floor(M.mod(cursor.c, tune.cols) / tune.seg));
    else if (e.key === ' ') { if (!e.repeat) setPlay(!playing); }
    else return;
    e.preventDefault();
  });
  const doUndo = () => { const u = undo.pop(); if (!u) return; tune.cells.set(u.cells); tune.lamps = u.lamps; houses.forEach((h, s) => { h.floors = topRow(s) + 1; }); $('undo').disabled = !undo.length; save(); };
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && e.target.id !== 'code') { e.preventDefault(); doUndo(); } });

  $('carol').innerHTML = '<option value="" disabled hidden>Choose a carol</option>' + [...carols, M.empty()].map((t, i) => `<option value="${i}">${t.name}</option>`).join('');
  $('carol').onchange = e => { show(M.carols()[e.target.value] || M.empty()); save(); };
  $('play').onclick = () => setPlay(!playing);
  $('compose').onclick = () => { show(M.compose(Math.floor(Math.random() * 1e6))); save(); setPlay(true); };
  $('speed').oninput = e => { const p = now(); tune.bpm = +e.target.value; if (playing) { t0 = ac.currentTime; p0 = pos = p; } save(); }; // notes already queued stay queued
  $('undo').onclick = doUndo;
  $('bar').onsubmit = e => e.preventDefault();
  $('share').onclick = () => { $('code').value = M.encode(tune); $('dlg-say').textContent = ''; $('dlg').showModal(); $('code').select(); };
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText($('code').value); $('dlg-say').textContent = 'Copied.'; } catch { $('code').select(); $('dlg-say').textContent = 'Copying was blocked. The code is selected, so copy it by hand.'; } };
  $('open').onclick = () => { try { show(M.decode($('code').value)); save(); $('dlg').close(); } catch { $('dlg-say').textContent = 'That code is incomplete or not a Carol Street tune. Check that all of it was pasted.'; } };
  $('close').onclick = () => $('dlg').close();

  // ---- opening night ----
  const opening = d => {
    let t = null, stored = null;
    try { stored = localStorage.getItem('carol-street'); } catch { /* private window */ }
    for (const code of [location.hash, d && d.code, stored]) if (!t && code) try { t = M.decode(code); } catch { /* try the next */ }
    // A stored carol that nobody changed gets its proper credit line back.
    const known = t && carols.find(c => c.name === t.name || M.encode(c) === M.encode(t));
    if (known) { t.name = known.name; t.about = known.about; }
    else if (t) t.about = 'Just as you left it';
    show(t || M.carols()[0]);
    say('Click any window to change the tune', 9000);
    new ResizeObserver(size).observe(cv); size();
    requestAnimationFrame(frame);
  };
  addEventListener('hashchange', () => { try { show(M.decode(location.hash)); } catch { /* not a tune */ } });
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ code: M.encode(tune) }));
  if (hot && hot.ready) hot.ready(opening); else opening(hot && hot.data);
}
