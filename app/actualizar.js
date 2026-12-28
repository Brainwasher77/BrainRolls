// Motor actualizable: la app trae uno incluido y baja los nuevos de GitHub Releases.
// Si un motor nuevo falla al abrir, se vuelve al incluido.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const APP = 2;   // sube cuando un motor nuevo necesite otra app
const URL_BASE = process.env.BRAINROLLS_URL || 'https://github.com/Brainwasher77/BrainRolls/releases/latest/download/';
const ARCHIVOS = ['index.html', 'vista.js', 'fx.js', 'puente.js', 'version.json'];
const leer = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const mayor = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };

class Motor {
  constructor(incluido, datos) { this.incluido = incluido; this.dir = path.join(datos, 'motor'); this.fallos = path.join(datos, 'fallidas.json'); this.marca = path.join(datos, 'abriendo.json'); }
  version(d) { return leer(path.join(d, 'version.json'), {}).version || '0.0.0'; }
  elegir() {
    const malas = leer(this.fallos, []), m = leer(this.marca, null);
    if (m && !malas.includes(m.version)) { malas.push(m.version); this.guardar(this.fallos, malas); }   // la vez pasada no llegó a abrir
    fs.rmSync(this.marca, { force: true });
    const v = this.version(this.dir), v0 = this.version(this.incluido);
    this.actual = v !== '0.0.0' && mayor(v, v0) && !malas.includes(v) && ARCHIVOS.every(a => fs.existsSync(path.join(this.dir, a))) ? this.dir : this.incluido;
    this.v = this.version(this.actual);
    if (this.actual === this.dir) this.guardar(this.marca, { version: v });
    return this.actual;
  }
  abrio() { fs.rmSync(this.marca, { force: true }); }
  guardar(f, o) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o)); }
  async buscar(fetch) {
    const pedir = async n => { const r = await fetch(URL_BASE + n, { cache: 'no-store' }); if (!r.ok) throw new Error(`${n}: ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
    const info = JSON.parse(await pedir('motor-info.json'));
    if (!/^\d+\.\d+\.\d+$/.test(info.version) || !mayor(info.version, this.v)) return { al_dia: true };
    if (leer(this.fallos, []).includes(info.version)) return { al_dia: true };
    if (info.app > APP) return { version: info.version, notas: info.notas, reinstalar: true };
    if (this.version(this.dir) !== info.version) {
      const b = await pedir('motor.json');
      if (crypto.createHash('sha256').update(b).digest('hex') !== info.sha256) throw new Error('la descarga llegó dañada');
      const m = JSON.parse(b); if (m.version !== info.version || !ARCHIVOS.every(a => typeof m.archivos[a] === 'string')) throw new Error('motor incompleto');
      const t = this.dir + '.nuevo', viejo = this.dir + '.viejo';
      for (const d of [t, viejo]) fs.rmSync(d, { recursive: true, force: true });
      fs.mkdirSync(t, { recursive: true }); for (const a of ARCHIVOS) fs.writeFileSync(path.join(t, a), m.archivos[a]);
      if (fs.existsSync(this.dir)) fs.renameSync(this.dir, viejo);
      fs.renameSync(t, this.dir); fs.rmSync(viejo, { recursive: true, force: true });
    }
    return { version: info.version, notas: info.notas, lista: true };
  }
}
module.exports = { Motor, ARCHIVOS, APP, mayor };
