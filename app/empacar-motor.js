const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { ARCHIVOS } = require('./actualizar'), m = path.join(__dirname, '..', 'motor'), d = path.join(__dirname, '..', 'dist');
const v = JSON.parse(fs.readFileSync(path.join(m, 'version.json')));
fs.mkdirSync(d, { recursive: true });
const b = JSON.stringify({ version: v.version, archivos: Object.fromEntries(ARCHIVOS.map(a => [a, fs.readFileSync(path.join(m, a), 'utf8')])) });
fs.writeFileSync(path.join(d, 'motor.json'), b);
fs.writeFileSync(path.join(d, 'motor-info.json'), JSON.stringify({ ...v, sha256: crypto.createHash('sha256').update(b).digest('hex') }));
console.log('motor', v.version);
