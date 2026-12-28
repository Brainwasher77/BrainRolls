// Entrada OSC opcional (rkbx_link, sobre todo en Windows). Solo escucha en este computador.
'use strict';
const dgram = require('dgram'), { performance } = require('perf_hooks');
function osc(b, out = []) {
  const str = o => { let e = o; while (e < b.length && b[e]) e++; return [b.toString('utf8', o, e), (e + 4) & ~3]; };
  if (b.toString('latin1', 0, 7) === '#bundle') { let o = 16; while (o + 4 <= b.length) { const n = b.readInt32BE(o); o += 4; if (n <= 0 || o + n > b.length) break; osc(b.subarray(o, o + n), out); o += n; } return out; }
  let [a, o] = str(0), t; [t, o] = str(o); const v = [];
  for (const c of t.slice(1)) { if (c === 'f') { v.push(b.readFloatBE(o)); o += 4; } else if (c === 'i') { v.push(b.readInt32BE(o)); o += 4; } else if (c === 's') { let s; [s, o] = str(o); v.push(s); } else break; }
  out.push([a, v]); return out;
}
function iniciar(decir, puerto = 4460) {
  let bpm = 0, ult = -1; const s = dgram.createSocket('udp4');
  s.on('message', m => { const t = performance.timeOrigin + performance.now(); let l; try { l = osc(m); } catch { return; }
    for (const [a, v] of l) { if (a === '/master/bpm/current') bpm = v[0]; else if (/^\/master\/beat\/subdiv\/4(\.0+)?$/.test(a) && bpm > 0) { const p = v[0] * 4; decir({ osc: { t, bpm, phase: p, playing: Math.abs(p - ult) > 1e-5 } }); ult = p; } } });
  s.on('error', () => { try { s.close(); } catch {} }); s.bind(puerto, '127.0.0.1'); return s;
}
module.exports = { iniciar, osc };
