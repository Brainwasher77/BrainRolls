// Lee el compás en la ventana de rekordbox: los triángulos rojos de la onda marcan el "1"
// y la línea del centro es lo que está sonando. De ahí salen el beat y el BPM con pitch.
'use strict';
const rojo = (d, i) => d[i] > 140 && d[i + 1] < d[i] * .45 && d[i + 2] < d[i] * .45;
const claro = (d, i) => Math.max(d[i], d[i + 1], d[i + 2]);

// Centros de los tramos rojos angostos y aislados de una línea de píxeles.
function tramos(d, w, y0, esc) {
  const out = [], b = y0 * w * 4, max = 9 * esc;
  for (let x = 0; x < w; x++) {
    if (!rojo(d, b + x * 4)) continue;
    let e = x, s = 0, sx = 0;
    while (e < w && rojo(d, b + e * 4)) { const p = d[b + e * 4]; s += p; sx += p * (e + .5); e++; }
    const n = e - x, m = Math.ceil(3 * esc);
    if (n >= 2 && n <= max && claro(d, b + Math.max(0, x - m) * 4) < 90 && claro(d, b + Math.min(w - 1, e - 1 + m) * 4) < 90) out.push(sx / s);
    x = e;
  }
  return out;
}
// Separación de compases: todas las distancias son múltiplos de la más corta.
function paso(xs) {
  if (xs.length < 2) return 0;
  let g = Infinity; for (let i = 1; i < xs.length; i++) g = Math.min(g, xs[i] - xs[i - 1]);
  if (g < 24) return 0;
  let t = 0; for (let i = 1; i < xs.length; i++) { const r = (xs[i] - xs[i - 1]) / g; if (Math.abs(r - Math.round(r)) > .08) return 0; t += Math.round(r); }
  return (xs[xs.length - 1] - xs[0]) / t;
}
function buscarFilas(d, w, h) {
  const esc = Math.max(1, w / 1800), bloques = []; let act = null;
  for (let y = 0; y < h; y++) {
    const xs = tramos(d, w, y, esc);
    if (xs.length >= 2 && paso(xs)) {
      if (act && y - act.y1 <= 2) { act.y1 = y; act.l.push([y, xs]); } else bloques.push(act = { y0: y, y1: y, l: [[y, xs]] });
    }
  }
  for (const b of bloques) { b.l.sort((p, q) => q[1].length - p[1].length); const n = b.l[0][1].length, m = b.l.filter(z => z[1].length === n).sort((p, q) => p[0] - q[0]); [b.y, b.xs] = m[m.length >> 1]; }
  const filas = [];
  for (let i = 0; i < bloques.length; i++) for (let j = i + 1; j < bloques.length; j++) {
    const a = bloques[i], b = bloques[j], dy = b.y - a.y;
    if (dy < 18 * esc) continue; if (dy > 220 * esc) break;
    const c = a.xs.filter(x => b.xs.some(z => Math.abs(x - z) < 1.6 * esc)).length;
    if (c >= 2 && c >= .6 * Math.min(a.xs.length, b.xs.length)) { filas.push([a.y, b.y]); i = j; break; }
  }
  return filas;
}
// Beat dentro del compás (0 a 4) bajo la línea del centro, o null.
function fase(d, w, ys, esc) {
  let xs = []; for (const y of ys) for (const x of tramos(d, w, y, esc)) { const k = xs.findIndex(z => Math.abs(z[0] - x) < 2 * esc); if (k < 0) xs.push([x, 1]); else { xs[k][0] = (xs[k][0] * xs[k][1] + x) / (xs[k][1] + 1); xs[k][1]++; } }
  let v = xs.map(z => z[0]).sort((a, b) => a - b), s = paso(v);
  if (!s) { v = xs.filter(z => z[1] > 1).map(z => z[0]).sort((a, b) => a - b); s = paso(v); }
  if (!s) return null;
  const c = w / 2; let izq = -1; v.forEach((x, i) => { if (x <= c) izq = i; });
  let x0 = izq >= 0 ? v[izq] : v[0], g = s;
  if (izq >= 0 && izq + 1 < v.length) { const q = v[izq + 1] - v[izq]; g = q / Math.round(q / s); }
  return (((c - x0) / g * 4) % 4 + 4) % 4;
}
// Convierte las fases de una onda en BPM y posición.
class Seguidor {
  constructor() { this.m = []; this.bpm = 0; this.mov = 0; }
  poner(t, f) {
    const m = this.m, u = m[m.length - 1];
    if (!u) { m.push([t, f]); return null; }
    if (t <= u[0]) return null;
    const d = ((f - u[1] % 4) % 4 + 6) % 4 - 2, dt = (t - u[0]) / 60000, v = d / dt;
    if (Math.abs(d) < .002) { if (t - this.mov > 200) this.m = [[t, f]]; return null; }     // quieta
    if (v < 30 || v > 320 || dt * 60000 > 400) { this.m = [[t, f]]; this.mov = t; return null; } // salto, cue o scratch
    this.mov = t; m.push([t, u[1] + d]);
    while (m.length > 2 && t - m[0][0] > 2000) m.shift();
    if (t - m[0][0] < 350 || m.length < 8) return null;
    let r = this.recta(m); const n = Math.min(10, m.length >> 1); let e = 0;
    for (const p of m.slice(-n)) e += p[1] - (r.a + r.b * (p[0] - r.t));
    if (Math.abs(e / n) > .012 && m.length > 14) { this.m = m.slice(-14); r = this.recta(this.m); }  // moviste el pitch
    const bpm = r.b * 60000; if (bpm < 40 || bpm > 260) return null;
    this.bpm = Math.abs(bpm - this.bpm) > .15 ? bpm : this.bpm + (bpm - this.bpm) * .15;
    return { t, bpm: this.bpm, phase: ((r.a + r.b * (t - r.t)) % 4 + 4) % 4 };
  }
  recta(m) { const n = m.length, t = m[n - 1][0]; let x = 0, y = 0, xx = 0, xy = 0; for (const p of m) { const q = p[0] - t; x += q; y += p[1]; xx += q * q; xy += q * p[1]; } const b = (n * xy - x * y) / (n * xx - x * x); return { t, b, a: (y - b * x) / n }; }
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let cv, cx, filas = [], seg = [], base = null, busca = -1e9, falla = 0, elegida = -1, manual = -1, W = 0, H = 0, ultMov = [], aviso = '';
  const ahora = () => performance.timeOrigin + performance.now();
  const estado = s => { if (s !== aviso) { aviso = s; postMessage({ estado: s, ondas: filas.length }); } };
  onmessage = async ({ data }) => {
    if ('onda' in data) { manual = data.onda; elegida = -1; return; }
    if (!data.cuadros) return;
    const r = data.cuadros.getReader(); aviso = '';
    for (;;) { const { value: f, done } = await r.read(); if (done) break; try { cuadro(f); } catch (e) { estado('error: ' + e.message); } f.close(); }
    postMessage({ fin: 1 });
  };
  function cuadro(f) {
    const n = ahora(), ts = f.timestamp / 1000, o = n - ts;
    base = base === null || Math.abs(o - base) > 1000 ? o : Math.min(base + .002, o);   // reloj del cuadro sin el retraso variable
    const t = ts + base, w = f.displayWidth, h = f.displayHeight;
    if (w !== W || h !== H) { W = w; H = h; cv = new OffscreenCanvas(w, h); cx = cv.getContext('2d', { willReadFrequently: true, alpha: false }); filas = []; busca = -1e9; }
    if (!filas.length || falla > 45) {
      if (n - busca < 1200) return; busca = n; falla = 0;
      const hh = Math.round(h * .7); cx.drawImage(f, 0, 0, w, h); filas = buscarFilas(cx.getImageData(0, 0, w, hh).data, w, hh);
      seg = filas.map(() => new Seguidor()); ultMov = filas.map(() => -1e9); elegida = -1;
      estado(filas.length ? 'ok' : 'sin-onda'); return;
    }
    const esc = Math.max(1, w / 1800), res = filas.map(([a, b], i) => {
      cx.drawImage(f, 0, a, w, 1, 0, 0, w, 1); cx.drawImage(f, 0, b, w, 1, 0, 1, w, 1);
      const p = fase(cx.getImageData(0, 0, w, 2).data, w, [0, 1], esc); if (p === null) return null;
      const s = seg[i].poner(t, p); if (s) ultMov[i] = n; return s || true;
    });
    if (res.every(x => x === null)) { falla++; return; } falla = 0; estado('ok');
    const viva = i => i >= 0 && n - ultMov[i] < 400;
    if (manual >= 0) elegida = Math.min(manual, filas.length - 1); else if (!viva(elegida)) { const k = ultMov.findIndex((_, i) => viva(i)); if (k >= 0) elegida = k; }
    const s = res[elegida]; if (s && s !== true) postMessage({ ...s, onda: elegida, ondas: filas.length });
  }
}
if (typeof module !== 'undefined') module.exports = { buscarFilas, fase, Seguidor };
