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

// ---- El número de BPM del plato (el que muestra rekordbox, ya con el pitch) ----
// Dígitos de 10x14 casillas, de 0 a 9 en brillo.
const PLANTILLAS = ['00378873000499999940189721798149920029946990000996798000089789800008988980000898798000089769900009964992002994189722798004999998300037887200', '00179950000589995000698699500076029950001002995000000299500000029950000002995000000299500000029950000002995000000399500089999999988999999998', '00478875000799999970399722699469920029960000002995000000699300000699700000699700001799500001898400000798300000599622222289999999988999999998', '00378875000699999970399622699447710019950000002994000013798100039985100003999850000000499500000007986880000898499622599607999999810047887510', '00000799200000499920000188992000069599200028729920007821992004950199201880019920693001992089999999988999999998111112993100000199200000019920', '19999999911999999991299300000029920000003992122000399699983049998899824773004996000000089800000007985770000897599512699418999999600057887400', '00168885000289999970089831699349920003206980000000797268861089889999818996005996899000089879900007985992000897189721699503899999700026887400', '89999999988999999998222222289600000059800000028940000008970000005992000001896000000599200000089800000039950000005993000000699200000079910000', '00578874000799889970499500599359910029944992003993079733797000699996000798668960598100299589700008978980000897699400499518998899810157887500', '00478873000799999950499612799179910029958980000997799000099859950069981899888898017897379800000008961340003994399612898007999998300057886200'];
const PL = PLANTILLAS.map(s => { const v = [...s].map(Number), m = v.reduce((a, b) => a + b) / 140; let q = 0; for (let i = 0; i < 140; i++) { v[i] -= m; q += v[i] * v[i]; } q = Math.sqrt(q); return v.map(x => x / q); });
function digito(d, w, b) {
  const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1; if (bw / bh < .50) return bw / bh > .25 ? 1 : -1;
  const v = new Array(140).fill(0); let m = 0;
  for (let j = 0; j < 14; j++) for (let i = 0; i < 10; i++) {
    const x0 = b.x0 + i * bw / 10, x1 = x0 + bw / 10, y0 = b.y0 + j * bh / 14, y1 = y0 + bh / 14; let s = 0, a = 0;
    for (let y = y0 | 0; y < y1; y++) for (let x = x0 | 0; x < x1; x++) { const k = (Math.min(x + 1, x1) - Math.max(x, x0)) * (Math.min(y + 1, y1) - Math.max(y, y0)); s += d[(y * w + x) * 4 + 1] * k; a += k; }
    m += v[j * 10 + i] = s / a;
  }
  m /= 140; let q = 0; for (let i = 0; i < 140; i++) { v[i] -= m; q += v[i] * v[i]; } q = Math.sqrt(q) || 1;
  let r = -1, c1 = 0, c2 = 0; PL.forEach((p, n) => { let c = 0; for (let i = 0; i < 140; i++) c += p[i] * v[i]; c /= q; if (c > c1) { c2 = c1; c1 = c; r = n; } else if (c > c2) c2 = c; });
  return c1 > .72 && c1 - c2 > .03 ? r : -1;
}
// Busca números "121.29": dos o tres cifras grandes, punto y dos pequeñas, claras sobre negro.
function leerBpm(d, w, h) {
  const visto = new Uint8Array(w * h), cs = [], pila = [], luz = p => { const i = p * 4; return Math.min(d[i], d[i + 1], d[i + 2]); };
  for (let p = 0; p < w * h; p++) {
    if (visto[p] || luz(p) < 145) continue;
    let x0 = w, x1 = 0, y0 = h, y1 = 0, n = 0; pila.push(p); visto[p] = 1;
    while (pila.length) {
      const q = pila.pop(), x = q % w, y = (q - x) / w; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= w || b >= h) continue; const k = b * w + a; if (!visto[k] && luz(k) >= 145) { visto[k] = 1; pila.push(k); } }
    }
    if (y1 - y0 < 60 && x1 - x0 < 50 && n > 1) cs.push({ x0, x1, y0, y1, h: y1 - y0 + 1, w: x1 - x0 + 1 });
  }
  cs.sort((a, b) => a.x0 - b.x0); const out = [], usado = new Set();
  for (const a of cs) {
    if (a.h < 10 || usado.has(a)) continue;
    const g = [a]; let u = a;
    for (const b of cs) if (b.x0 > u.x1 && b.x0 - u.x1 < a.h * .6 && Math.abs(b.y0 - a.y0) <= a.h * .1 && Math.abs(b.h - a.h) <= a.h * .1) { g.push(b); u = b; }
    if (g.length < 2 || g.length > 3) continue;
    const punto = cs.find(b => b.x0 > u.x1 && b.x0 - u.x1 < a.h * .6 && b.h < a.h * .3 && b.w < a.h * .3 && Math.abs(b.y1 - a.y1) < a.h * .25); if (!punto) continue;
    const f = []; let z = punto;
    for (const b of cs) if (b.x0 > z.x1 && b.x0 - z.x1 < a.h * .4 && b.h > a.h * .55 && b.h < a.h * .9 && Math.abs(b.y1 - punto.y1) <= a.h * .12) { f.push(b); z = b; }
    if (f.length !== 2) continue;
    const fondo = (Math.max(0, a.y0 - 2) * w + Math.max(0, a.x0 - 2)) * 4; if (d[fondo + 1] > 14) continue;   // el plato es negro puro
    const n = [...g, ...f].map(b => digito(d, w, b)); g.forEach(b => usado.add(b)); if (n.includes(-1)) continue;
    const bpm = +(n.slice(0, -2).join('') + '.' + n.slice(-2).join('')); if (bpm < 40 || bpm > 300) continue;
    out.push({ bpm, x0: a.x0, x1: z.x1, y0: a.y0, y1: Math.max(a.y1, z.y1), h: a.h });
  }
  return out;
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
  // Con el BPM exacto de rekordbox la onda solo pone la posición.
  posicion(t, bpm) { const m = this.m.slice(-14), b = bpm / 60000; let a = 0; for (const p of m) a += p[1] - b * (p[0] - t); return ((a / m.length) % 4 + 4) % 4; }
  recta(m) { const n = m.length, t = m[n - 1][0]; let x = 0, y = 0, xx = 0, xy = 0; for (const p of m) { const q = p[0] - t; x += q; y += p[1]; xx += q * q; xy += q * p[1]; } const b = (n * xy - x * y) / (n * xx - x * x); return { t, b, a: (y - b * x) / n }; }
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let platos = [], leido = -1e9, buscaN = -1e9, par = {}, cn, cnx, cv, cx, filas = [], seg = [], base = null, busca = -1e9, falla = 0, elegida = -1, manual = -1, W = 0, H = 0, ultMov = [], aviso = '';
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
    if (w !== W || h !== H) { W = w; H = h; cv = new OffscreenCanvas(w, h); cx = cv.getContext('2d', { willReadFrequently: true, alpha: false }); filas = []; busca = -1e9; platos = []; buscaN = -1e9; par = {}; cn = new OffscreenCanvas(1, 1); cnx = cn.getContext('2d', { willReadFrequently: true, alpha: false }); }
    if (!filas.length || falla > 45) {
      if (n - busca < 1200) return; busca = n; falla = 0;
      const hh = Math.round(h * .7); cx.drawImage(f, 0, 0, w, h); filas = buscarFilas(cx.getImageData(0, 0, w, hh).data, w, hh);
      seg = filas.map(() => new Seguidor()); ultMov = filas.map(() => -1e9); elegida = -1; platos = []; buscaN = -1e9; par = {};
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
    numeros(f, n, w, h);
    const s = res[elegida]; if (!s || s === true) return;
    const x = exacto(elegida, s.bpm, n); if (x) { s.bpm = x; s.phase = seg[elegida].posicion(s.t, x); }
    postMessage({ ...s, exacto: !!x, onda: elegida, ondas: filas.length });
  }
  // En pantallas normales los números se amplían al doble para leerlos bien.
  function trozo(f, x, y, w, h) { const k = W < 2600 ? 2 : 1, a = w * k, b = h * k; if (cn.width !== a || cn.height !== b) { cn.width = a; cn.height = b; } cnx.drawImage(f, x, y, w, h, 0, 0, a, b); return leerBpm(cnx.getImageData(0, 0, a, b).data, a, b).map(r => ({ bpm: r.bpm, x0: r.x0 / k, x1: r.x1 / k, y0: r.y0 / k, y1: r.y1 / k, h: r.h / k })); }
  function numeros(f, n, w, h) {
    if (!platos.length || platos.some(p => p.mal > 15)) {
      if (n - buscaN < 1500) return; buscaN = n; par = {};
      const y = filas[filas.length - 1][1] + 4, hh = Math.min(h - y, Math.round(h * .42));
      platos = trozo(f, 0, y, w, hh).map(p => ({ x: Math.max(0, Math.round(p.x0 - p.h * 2)), y: Math.round(y + p.y0 - p.h * .6), w: Math.round(p.x1 - p.x0 + p.h * 4), h: Math.round(p.h * 2.4), bpm: p.bpm, mal: 0 }));
      return;
    }
    if (n - leido < 70) return; leido = n;
    for (const p of platos) { const r = trozo(f, p.x, p.y, p.w, p.h)[0]; if (r) { p.bpm = r.bpm; p.mal = 0; } else p.mal++; }
  }
  // Qué número es de qué onda: el mismo lugar y que coincida con lo que se mueve. Una vez confirmado, manda el número.
  function exacto(i, bpm, n) {
    const cerca = p => p && p.mal < 6 && Math.abs(p.bpm / bpm - 1) < .015; let a = par[i];
    if (a) { if (cerca(a.p)) a.t = n; else if (n - a.t > 1500 || a.p.mal > 5) { delete par[i]; a = null; } }
    if (!a) { const p = platos.length === filas.length && cerca(platos[i]) ? platos[i] : platos.filter(cerca).sort((q, r) => Math.abs(q.bpm - bpm) - Math.abs(r.bpm - bpm))[0]; if (!p) return 0; a = par[i] = { p, t: n }; }
    return a.p.bpm;
  }
}
if (typeof module !== 'undefined') module.exports = { leerBpm, buscarFilas, fase, Seguidor };
