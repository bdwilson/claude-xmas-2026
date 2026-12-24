// Carol Street: the musical half. No DOM, no audio, so Node can test it.
//
// A tune is a grid. Columns are eighth notes, rows are scale steps (row 0 is the
// low "so" below the tonic). A cell is 0 dark, 1 lit, or 2 stained glass (a
// semitone higher). Lamps hold one chord per house: 0 for none, else 1 to 7.
const Music = (() => {
  const ROWS = 14, LOW = -3, MAX_HOUSES = 63;
  const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
  const mod = (a, n) => ((a % n) + n) % n;

  const blank = o => {
    const t = { name: 'Empty street', about: 'Light a window to begin', minor: false, seg: 4, key: 67, bpm: 110, lamps: [], ...o };
    t.cols = t.lamps.length * t.seg;
    t.cells = new Uint8Array(t.cols * ROWS);
    return t;
  };

  // Semitones above the tonic for a scale degree (0 = tonic, 7 = the octave).
  const semis = (deg, minor) => 12 * Math.floor(deg / 7) + (minor ? MINOR : MAJOR)[mod(deg, 7)];
  const pitch = (t, row, cell = 1) => t.key + semis(row + LOW, t.minor) + (cell === 2 ? 1 : 0);

  // Midi notes of a chord: bass, then the triad. The fifth chord is major even in minor keys.
  const chord = (t, n) => {
    if (!n) return [];
    const third = semis(n + 1, t.minor) + (t.minor && n === 5 ? 1 : 0);
    const root = semis(n - 1, t.minor), fifth = semis(n + 3, t.minor);
    const base = t.key - 12;
    return [base + root - 12, base + root, base + third, base + fifth];
  };
  const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const noteName = m => NAMES[mod(m, 12)];
  const chordName = (t, n) => {
    if (!n) return '–';
    const [, r, th, f] = chord(t, n);
    return noteName(r) + (f - r === 6 ? '°' : th - r === 3 ? 'm' : '');
  };

  // Score notation: "5,:2" is the low fifth for two eighths, "1'" the high tonic,
  // "#4" a raised fourth, "-" a rest. "|" marks a bar and is checked.
  const parse = (o, score, lamps) => {
    const t = blank({ ...o, lamps: lamps.trim().split(/\s+/).map(Number) });
    const bar = t.seg === 4 ? 8 : 6;
    let col = 0;
    score.trim().split('|').forEach((b, i) => {
      const start = col;
      for (const tok of b.trim().split(/\s+/)) {
        const m = /^(#?)([1-7]|-)([,']?):(\d)$/.exec(tok);
        if (!m) throw new Error(`${t.name}: bad note "${tok}"`);
        if (m[2] !== '-') {
          const deg = m[2] - 1 + (m[3] === "'" ? 7 : m[3] === ',' ? -7 : 0);
          t.cells[col * ROWS + deg - LOW] = m[1] ? 2 : 1;
        }
        col += +m[4];
      }
      if (col - start !== bar) throw new Error(`${t.name}: bar ${i + 1} is ${col - start} long`);
    });
    if (col !== t.cols) throw new Error(`${t.name}: ${col} steps for ${t.cols} columns`);
    return t;
  };

  const jingleA = '3:2 3:2 3:4 | 3:2 3:2 3:4 | 3:2 5:2 1:3 2:1 | 3:8 | 4:2 4:2 4:3 4:1 | 4:2 3:2 3:2 3:1 3:1';
  const wenA = '1:2 1:2 1:2 2:2 | 1:2 1:2 5,:4 | 6,:2 5,:2 6,:2 7,:2 | 1:4 1:4';
  const deckA = '5:3 4:1 3:2 2:2 | 1:2 2:2 3:2 1:2 | 2:1 3:1 4:1 2:1 3:3 2:1 | 1:2 7,:2 1:4';
  const silentB = '6:4 6:2 | 1\':3 7:1 6:2 | 5:3 6:1 5:2 | 3:6';
  const bell = '3:2 2:1 3:1 1:2';

  const carols = () => {
    const shch = parse({ name: 'Bells after Shchedryk', about: 'Built on the four-note figure Mykola Leontovych used, 1916', minor: true, seg: 6, key: 67, bpm: 168 },
      Array(16).fill(bell).join('|'), '0 0 0 0 1 7 6 5 1 7 6 5 1 1 1 1');
    for (let b = 4; b < 16; b++) {
      if (b < 12) shch.cells[b * 6 * ROWS + 3 - [0, 1, 2, 3][b % 4]] = 1; // a slow descending line underneath
      if (b >= 8 && b < 12) [[0, 9], [2, 8], [3, 9], [4, 7]].forEach(([c, d]) => { shch.cells[(b * 6 + c) * ROWS + d - LOW] = 1; });
    }
    return [
      parse({ name: 'Jingle Bells', about: 'James Lord Pierpont, 1857', key: 67, bpm: 176 },
        `${jingleA} | 3:2 2:2 2:2 3:2 | 2:4 5:4 | ${jingleA} | 5:2 5:2 4:2 2:2 | 1:8`,
        '1 1 1 1 1 1 1 1 4 4 1 1 2 2 5 5 1 1 1 1 1 1 1 1 4 4 1 1 5 5 1 1'),
      parse({ name: 'Silent Night', about: 'Franz Xaver Gruber, 1818', seg: 6, key: 65, bpm: 96 },
        `5:3 6:1 5:2 | 3:6 | 5:3 6:1 5:2 | 3:6 | 2':4 2':2 | 7:6 | 1':4 1':2 | 5:6 | ${silentB} | ${silentB} |
         2':4 2':2 | 4':3 2':1 7:2 | 1':6 | 3':6 | 1':2 5:2 3:2 | 5:3 4:1 2:2 | 1:6 | -:6`,
        '1 1 1 1 5 5 1 1 4 4 1 1 4 4 1 1 5 5 1 1 1 5 1 1'),
      parse({ name: 'Deck the Halls', about: 'Welsh tune, “Nos Galan”', key: 65, bpm: 152 },
        `${deckA} | ${deckA} | 2:3 3:1 4:2 2:2 | 3:3 4:1 5:2 2:2 | 3:1 #4:1 5:2 6:1 7:1 1':2 | 7:2 6:2 5:4 |
         5:3 4:1 3:2 2:2 | 1:2 2:2 3:2 1:2 | 6:1 6:1 6:1 6:1 5:3 4:1 | 3:2 2:2 1:4`,
        '1 1 1 1 5 1 5 1 1 1 1 1 5 1 5 1 5 5 1 5 1 1 5 5 1 1 1 1 4 1 5 1'),
      parse({ name: 'Good King Wenceslas', about: 'Spring carol “Tempus adest floridum”, printed 1582', key: 67, bpm: 144 },
        `${wenA} | ${wenA} | 5:2 4:2 3:2 2:2 | 3:2 2:2 1:4 | 6,:2 5,:2 6,:2 7,:2 | 1:4 1:4 |
         5,:2 5,:2 6,:2 7,:2 | 1:2 1:2 2:4 | 5:2 4:2 3:2 2:2 | 1:4 4:4 | 1:8`,
        '1 1 1 5 4 5 1 1 1 1 1 5 4 5 1 1 1 5 1 1 4 5 1 1 5 5 1 5 1 5 1 4 1 1'),
      parse({ name: 'Joy to the World', about: 'Arranged by Lowell Mason, 1839', key: 62, bpm: 132 },
        `1':4 7:3 6:1 | 5:6 4:2 | 3:4 2:4 | 1:6 5:2 | 6:6 6:2 | 7:6 7:2 | 1':6 1':2 | 1':2 7:2 6:2 5:2 |
         5:3 4:1 3:2 1':2 | 1':2 7:2 6:2 5:2 | 5:3 4:1 3:2 3:2 | 3:2 3:2 3:2 3:1 4:1 | 5:6 4:1 3:1 |
         2:2 2:2 2:2 2:1 3:1 | 4:6 3:1 2:1 | 1:2 1':4 6:2 | 5:3 4:1 3:2 4:2 | 3:4 2:4 | 1:8`,
        '1 5 1 1 1 5 1 1 4 4 5 5 1 1 1 1 1 1 1 1 1 1 1 1 1 1 5 5 5 5 1 4 1 4 1 5 1 1'),
      parse({ name: 'We Wish You a Merry Christmas', about: 'Traditional, West Country of England', seg: 6, key: 67, bpm: 168 },
        `-:4 5,:2 | 1:2 1:1 2:1 1:1 7,:1 | 6,:2 6,:2 6,:2 | 2:2 2:1 3:1 2:1 1:1 | 7,:2 5,:2 5,:2 |
         3:2 3:1 4:1 3:1 2:1 | 1:2 6,:2 5,:1 5,:1 | 6,:2 2:2 7,:2 | 1:4 5,:2 | 1:2 1:2 1:2 | 7,:4 7,:2 |
         1:2 7,:2 6,:2 | 5,:4 2:2 | 3:2 2:2 1:2 | 5:2 5,:2 5,:1 5,:1 | 6,:2 2:2 7,:2 | 1:6`,
        '0 1 4 2 5 3 6 5 1 1 5 4 5 1 1 5 1'),
      shch,
    ];
  };

  // ---- a small composer ----
  const rng = seed => () => { // mulberry32
    seed = (seed + 0x6D2B79F5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const isTone = (deg, n) => [0, 2, 4].includes(mod(deg - (n - 1), 7));

  // AABA, like most carols: a phrase that asks, the same phrase that answers,
  // something new, then the answer again.
  // Phrases are written separately, so a draft whose joins leap too far to sing
  // is thrown away and written again.
  const compose = seed => {
    const r = rng(seed);
    for (;;) { const t = draft(seed, r); if (widestLeap(t) <= 4) return t; }
  };
  const widestLeap = t => {
    let prev = null, widest = 0;
    t.cells.forEach((v, i) => { if (v) { const row = i % ROWS; if (prev !== null) widest = Math.max(widest, Math.abs(row - prev)); prev = row; } });
    return widest;
  };
  const draft = (seed, r) => {
    const pick = a => a[Math.floor(r() * a.length)];
    const minor = r() < .4, waltz = r() < .45, bar = waltz ? 6 : 8;
    const beats = waltz ? [[2, 2, 2], [3, 1, 2], [4, 2], [2, 1, 1, 2], [2, 2, 1, 1]]
      : [[2, 2, 2, 2], [3, 1, 2, 2], [2, 2, 4], [2, 1, 1, 2, 2], [2, 2, 3, 1], [4, 2, 2]];
    const hold = waltz ? [6] : pick([[8], [4, 4]]);
    const half = pick(minor ? [[1, 6, 4, 5], [1, 7, 6, 5], [1, 4, 1, 5]] : [[1, 6, 4, 5], [1, 4, 1, 5], [1, 5, 6, 5], [1, 3, 4, 5]]);
    const away = pick(minor ? [[3, 7, 6, 5], [4, 1, 7, 5], [6, 3, 4, 5]] : [[4, 1, 2, 5], [6, 3, 4, 5], [4, 5, 6, 5]]);
    const rhythmA = pick(beats), rhythmB = pick(beats);
    let deg = pick([0, 2, 4]);

    const writeBar = (n, rhythm, last) => {
      let at = 0;
      return rhythm.map((len, i) => {
        const strong = at === 0 || (!waltz && at === 4);
        const reach = strong ? [-4, -3, -2, -1, 0, 1, 2, 3, 4] : [-2, -1, -1, 0, 1, 1, 2];
        let to = reach.map(d => deg + d).filter(d => d >= -1 && d <= 9 && (!strong || isTone(d, n)));
        if (last && i === rhythm.length - 1) to = [0, 7].sort((a, b) => Math.abs(a - deg) - Math.abs(b - deg)).slice(0, 1);
        else if (strong) { const near = to.filter(d => Math.abs(d - deg) <= 2 && d !== deg); if (near.length && r() < .75) to = near; }
        deg = pick(to);
        const note = { at, deg };
        at += len;
        return note;
      });
    };
    const phrase = (chords, rs, last) => chords.map((n, i) => ({ n, notes: writeBar(n, i === 3 ? hold : rs[i % 2], last && i === 3) }));
    const ask = phrase(half, [rhythmA, rhythmB]);
    deg = ask[1].notes.at(-1).deg;
    const close = [5, 1].map((n, i) => ({ n, notes: writeBar(n, i ? hold : rhythmA, i === 1) }));
    const answer = [ask[0], ask[1], ...close];
    const bridge = phrase(away, [rhythmB, rhythmA]);
    const bars = [...ask, ...answer, ...bridge, ...answer];

    const t = blank({
      name: `${pick(['The Cat', 'The Baker', 'A Lantern', 'The Last Tram', 'The Owl', 'A Kettle', 'The Postman', 'A Snowman', 'The Clock', 'A Robin'])} ${pick(['of Frost Lane', 'at Midnight', 'in the Snow', 'by the Fire', 'on the Roof', 'at the Window', 'of Pine Hill', 'after Supper'])}`,
      about: `Composed on the spot, number ${seed}`, minor, seg: waltz ? 6 : 4, key: 62 + Math.floor(r() * 6),
      bpm: waltz ? 130 + Math.floor(r() * 5) * 8 : 120 + Math.floor(r() * 6) * 8,
      lamps: bars.flatMap(b => waltz ? [b.n] : [b.n, b.n]),
    });
    bars.forEach((b, i) => b.notes.forEach(({ at, deg: d }) => {
      // The leading note is raised when it sits over the fifth chord of a minor key.
      t.cells[(i * bar + at) * ROWS + d - LOW] = minor && b.n === 5 && mod(d, 7) === 6 ? 2 : 1;
    }));
    return t;
  };

  // ---- share codes: letters and digits only, so they survive in a URL hash ----
  const B32 = 'abcdefghijklmnopqrstuvwxyz234567', CH = " abcdefghijklmnopqrstuvwxyz'";
  const encode = t => {
    let bits = '';
    const put = (v, n) => { bits += v.toString(2).padStart(n, '0'); };
    const name = [...t.name.toLowerCase()].filter(c => CH.includes(c)).slice(0, 31);
    put(1, 3); put(+t.minor, 1); put(+(t.seg === 6), 1); put(t.key - 48, 5); put(t.bpm, 8);
    put(name.length, 5); name.forEach(c => put(CH.indexOf(c), 5));
    put(t.lamps.length, 6); t.lamps.forEach(n => put(n, 3));
    for (let c = 0; c < t.cols; c++) {
      for (let r = 0; r < ROWS; r++) { const v = t.cells[c * ROWS + r]; if (v) { put(1, 1); put(r, 4); put(v - 1, 1); } }
      put(0, 1);
    }
    while (bits.length % 5) bits += '0';
    return 'tune-' + bits.match(/.{5}/g).map(b => B32[parseInt(b, 2)]).join('');
  };
  const decode = code => {
    const m = /tune-([a-z2-7]+)\s*$/.exec(code.trim());
    if (!m || m[1].length > 8000) throw new Error('not a tune code');
    const bits = [...m[1]].map(c => B32.indexOf(c).toString(2).padStart(5, '0')).join('');
    let p = 0;
    const get = n => { if (p + n > bits.length) throw new Error('tune code is cut short'); return parseInt(bits.slice(p, p += n), 2); };
    if (get(3) !== 1) throw new Error('unknown tune version');
    const minor = !!get(1), seg = get(1) ? 6 : 4, key = get(5) + 48, bpm = Math.min(240, Math.max(60, get(8)));
    const name = Array.from({ length: get(5) }, () => CH[get(5)] || ' ').join('').replace(/(^| )[a-z]/g, s => s.toUpperCase());
    const lamps = Array.from({ length: get(6) }, () => get(3));
    if (!lamps.length) throw new Error('that street has no houses');
    const t = blank({ name: name || 'A tune from a friend', about: 'Opened from a tune code', minor, seg, key, bpm, lamps });
    for (let c = 0; c < t.cols; c++) while (get(1)) { const r = get(4), v = get(1) + 1; if (r >= ROWS) throw new Error('bad note'); t.cells[c * ROWS + r] = v; }
    return t;
  };

  const empty = () => blank({ lamps: [1, 1, 6, 6, 4, 4, 5, 5, 1, 1, 6, 6, 4, 5, 1, 1], bpm: 132 });
  return { ROWS, LOW, MAX_HOUSES, mod, rng, blank, empty, pitch, chord, chordName, noteName, isTone, carols, compose, encode, decode };
})();
if (typeof module !== 'undefined') module.exports = Music;
