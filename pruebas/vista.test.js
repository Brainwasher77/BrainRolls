const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { PNG } = require('pngjs'), { leerBpm, buscarFilas, fase, Seguidor } = require('../motor/vista');
test('encuentra las dos ondas en una pantalla real de rekordbox', () => {
  const p = PNG.sync.read(fs.readFileSync(path.join(__dirname, 'fixtures/ondas.png')));
  const f = buscarFilas(p.data, p.width, p.height); assert.equal(f.length, 2);
  const [a, b] = f.map(y => fase(p.data, p.width, y, 1));
  assert.ok(Math.abs(a - 1.10) < .03, a); assert.ok(Math.abs(b - 2.81) < .03, b);
});
test('no inventa ondas en una imagen vacía', () => assert.deepEqual(buscarFilas(new Uint8Array(1800 * 300 * 4), 1800, 300), []));
test('sigue el tempo, el pitch y la pausa', () => {
  const s = new Seguidor(); let b = 0, r, t = 0; const andar = (bpm, seg) => { for (let i = 0; i < seg * 60; i++) { t += 1000 / 60; b += bpm / 60 / 60; const q = s.poner(t, (b + (Math.random() - .5) * .004 + 4) % 4); if (q) r = q; } };
  andar(78.53, 4); assert.ok(Math.abs(r.bpm - 78.53) < .15, r.bpm);
  andar(83.24, 2); assert.ok(Math.abs(r.bpm - 83.24) < .2, r.bpm);
  assert.ok(Math.abs(((r.phase - b + 2) % 4 + 4) % 4 - 2) < .02);
  let vivo = 0; for (let i = 0; i < 60; i++) { t += 16.7; if (s.poner(t, b % 4)) vivo++; } assert.equal(vivo, 0);
});
for (const n of ['121.29', '112.09', '78.53', '78.62']) test('lee ' + n + ' en un plato real', () => {
  const p = PNG.sync.read(fs.readFileSync(path.join(__dirname, 'fixtures', n + '.png'))); assert.deepEqual(leerBpm(p.data, p.width, p.height).map(r => r.bpm), [+n]);
});
