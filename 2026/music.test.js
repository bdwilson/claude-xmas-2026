// node --test 2026/music.test.js
const test = require('node:test'), assert = require('node:assert/strict');
const M = require('./music.js');
const melody = t => { // top note of every column that has one
  const out = [];
  for (let c = 0; c < t.cols; c++) for (let r = M.ROWS - 1; r >= 0; r--) if (t.cells[c * M.ROWS + r]) { out.push({ c, r, v: t.cells[c * M.ROWS + r] }); break; }
  return out;
};
const first = (t, n) => melody(t).slice(0, n).map(x => M.noteName(M.pitch(t, x.r, x.v))).join(' ');

test('every carol parses with full bars and starts on the right notes', () => {
  const got = Object.fromEntries(M.carols().map(t => [t.name, first(t, 7)]));
  assert.equal(got['Jingle Bells'], 'B B B B B B B');
  assert.equal(got['Silent Night'], 'C D C A C D C');
  assert.equal(got['Joy to the World'], 'D C♯ B A G F♯ E');
  assert.equal(got['Deck the Halls'], 'C B♭ A G F G A');
  assert.equal(got['Good King Wenceslas'], 'G G G A G G D');
  assert.equal(got['Bells after Shchedryk'], 'B♭ A B♭ G B♭ A B♭');
});
test('the raised fourth in Deck the Halls is a semitone under the fifth', () => {
  const t = M.carols().find(x => x.name === 'Deck the Halls'), s = melody(t).filter(x => x.v === 2);
  assert.equal(s.length, 1);
  assert.equal(M.noteName(M.pitch(t, s[0].r, 2)), 'B');
});
test('chords are spelled correctly', () => {
  const c = M.blank({ key: 60, lamps: [1] }), a = M.blank({ key: 57, minor: true, lamps: [1] });
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(n => M.chordName(c, n)), ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°']);
  assert.deepEqual([1, 3, 4, 5, 6, 7].map(n => M.chordName(a, n)), ['Am', 'C', 'Dm', 'E', 'F', 'G']);
});
test('tune codes round trip and use only URL-safe characters', () => {
  for (const t of [...M.carols(), M.empty(), ...Array.from({ length: 200 }, (_, i) => M.compose(i))]) {
    const code = M.encode(t), u = M.decode(code);
    assert.match(code, /^tune-[a-z2-7]+$/);
    assert.deepEqual([...u.cells], [...t.cells]);
    for (const k of ['lamps', 'minor', 'seg', 'key', 'bpm']) assert.deepEqual(u[k], t[k]);
    assert.equal(u.name.toLowerCase(), t.name.toLowerCase());
  }
});
test('damaged codes are refused, never half opened', () => {
  const code = M.encode(M.carols()[0]);
  for (const bad of ['', 'hello', 'tune-', 'tune-a', code.slice(0, 60), 'tune-' + '7'.repeat(300)]) assert.throws(() => M.decode(bad));
});
test('2,000 composed carols obey the rules', () => {
  for (let s = 0; s < 2000; s++) {
    const t = M.compose(s), m = melody(t), bar = t.seg === 4 ? 8 : 6;
    assert.equal(t.cols, 16 * bar);
    assert.equal(M.mod(m.at(-1).r + M.LOW, 7), 0, `seed ${s} ends on the tonic`);
    assert.deepEqual([...t.cells.slice(4 * bar * M.ROWS, 8 * bar * M.ROWS)], [...t.cells.slice(12 * bar * M.ROWS)]);
    for (const [i, n] of m.entries()) {
      if (i) assert.ok(Math.abs(n.r - m[i - 1].r) <= 4, `seed ${s} leap`);
      if (n.c % bar === 0 && n.c + bar < t.cols) assert.ok(M.isTone(n.r + M.LOW, t.lamps[n.c / t.seg]), `seed ${s} downbeat`);
    }
    assert.deepEqual([...M.compose(s).cells], [...t.cells]);
  }
});
