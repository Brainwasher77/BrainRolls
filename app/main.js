// BrainRolls by @BRAINWASHERDJ
'use strict';
const { app, BrowserWindow, ipcMain, protocol, net, session, desktopCapturer, systemPreferences, shell, Menu, powerSaveBlocker } = require('electron');
const { spawn, execFile } = require('child_process');
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const { Motor, ARCHIVOS } = require('./actualizar');

for (const s of ['disable-renderer-backgrounding', 'disable-background-timer-throttling', 'disable-backgrounding-occluded-windows']) app.commandLine.appendSwitch(s);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
protocol.registerSchemesAsPrivileged([{ scheme: 'brainrolls', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (process.env.BRAINROLLS_DATOS) app.setPath('userData', process.env.BRAINROLLS_DATOS);
if (!app.requestSingleInstanceLock()) app.quit();

const ORIGEN = 'brainrolls://app', AJUSTES = 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture';
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json' };
let win, motor, puente, fx = null;
const mia = wc => !!win && wc === win.webContents && wc.getURL().startsWith(ORIGEN);
const decir = m => { if (win && !win.isDestroyed()) win.webContents.send('br', m); };

async function ventanaRekordbox() {
  const l = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } });
  return l.find(s => /^rekordbox\b/i.test(s.name)) || null;
}
async function revisar() {
  try { const r = await motor.buscar((u, o) => net.fetch(u, o)); if (!r.al_dia) decir({ actualizacion: r }); return r; }
  catch (e) { return { error: e.message }; }
}
// Efectos sobre la canción (Mac): un proceso aparte. Si se cierra, rekordbox vuelve a sonar directo.
function fxAbrir() {
  if (process.platform !== 'darwin') return 'Los efectos sobre la canción solo están en Mac.';
  if (fx) return true;
  const b = app.isPackaged ? path.join(process.resourcesPath, 'insercion') : path.join(__dirname, '..', 'dist-nativo', 'insercion');
  if (!fs.existsSync(b)) return 'Falta el motor de audio. Reinstala BrainRolls.';
  const h = spawn(b, [], { stdio: ['pipe', 'pipe', 'ignore'] }); fx = h; let r = '', ult = null;
  h.stdin.on('error', () => {}); h.on('error', () => {});
  h.stdout.on('data', d => { r += d; let i; while ((i = r.indexOf('\n')) >= 0) { try { const m = JSON.parse(r.slice(0, i)); if (m.estado === 'error') ult = m; else decir({ fx: m }); } catch {} r = r.slice(i + 1); } });
  h.on('close', () => { if (fx === h) { fx = null; decir({ fx: ult || { estado: 'cerrado' } }); } });
  return true;
}
function fxCerrar() { const h = fx; fx = null; if (h) { try { h.stdin.end('fin\n'); } catch {} setTimeout(() => h.kill(), 800); } }
const num = x => typeof x === 'number' && Number.isFinite(x);
const PEDIDOS = {
  fxAbrir, fxCerrar,
  fx: o => { if (fx) fx.stdin.write(Object.entries(o).filter(([k, v]) => /^\d+$/.test(k) && num(v)).map(([k, v]) => `p ${k} ${v.toFixed(5)}\n`).join('')); },
  fxt: a => { if (fx && a.length === 3 && a.every(num)) fx.stdin.write(`t ${a[0].toFixed(4)} ${a[1].toFixed(5)} ${a[2].toFixed(3)}\n`); },
  version: () => ({ version: motor.v, incluido: motor.actual === motor.incluido }),
  permiso: () => process.platform === 'darwin' ? systemPreferences.getMediaAccessStatus('screen') : 'granted',
  ajustes: () => shell.openExternal(AJUSTES),
  // Borra el permiso guardado de BrainRolls (solo el suyo) para que macOS lo vuelva a preguntar.
  reparar: () => new Promise(ok => { if (process.platform !== 'darwin') return ok(false); execFile('/usr/bin/tccutil', ['reset', 'ScreenCapture', 'com.brainwasher77.brainrolls'], e => { if (e) return ok(false); app.relaunch(); app.quit(); ok(true); }); }),
  rekordbox: async () => { try { return !!(await ventanaRekordbox()); } catch { return false; } },
  revisar, abrio: () => motor.abrio(),
  reiniciar: () => { app.relaunch(); app.quit(); },
  descargar: () => shell.openExternal('https://github.com/Brainwasher77/BrainRolls/releases/latest'),
  encima: v => win.setAlwaysOnTop(!!v, 'floating')
};

function abrir() {
  win = new BrowserWindow({
    width: 1000, height: 960, minWidth: 380, minHeight: 520, backgroundColor: '#0b0909', title: 'BrainRolls', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false }
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith(ORIGEN)) e.preventDefault(); });
  win.on('closed', () => { win = null; });
  win.loadURL(ORIGEN + '/index.html');
}
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('will-quit', fxCerrar);
app.on('window-all-closed', () => app.quit());

app.whenReady().then(() => {
  const incluido = app.isPackaged ? path.join(process.resourcesPath, 'motor') : path.join(__dirname, '..', 'motor');
  motor = new Motor(incluido, app.getPath('userData'));
  const dir = motor.elegir();
  protocol.handle('brainrolls', q => {
    const n = path.basename(new URL(q.url).pathname) || 'index.html';
    if (!ARCHIVOS.includes(n)) return new Response('', { status: 404 });
    return new Response(fs.readFileSync(path.join(dir, n)), { headers: { 'Content-Type': TIPOS[path.extname(n)], 'Cache-Control': 'no-store' } });
  });
  const s = session.defaultSession, si = new Set(['media', 'midi', 'midiSysex', 'speaker-selection', 'display-capture']);
  s.setPermissionCheckHandler((wc, p) => (!wc || mia(wc)) && si.has(p));
  s.setPermissionRequestHandler((wc, p, cb) => cb(mia(wc) && si.has(p)));
  s.setDisplayMediaRequestHandler(async (_q, cb) => { try { const v = await ventanaRekordbox(); cb(v ? { video: v } : {}); } catch { cb({}); } });
  ipcMain.handle('br', (e, que, x) => { if (!mia(e.sender) || !Object.hasOwn(PEDIDOS, que)) throw new Error('no permitido'); return PEDIDOS[que](x); });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []), { role: 'editMenu', label: 'Edición' },
    { label: 'Ventana', submenu: [{ label: 'Siempre encima', type: 'checkbox', click: i => win && win.setAlwaysOnTop(i.checked, 'floating') }, { role: 'togglefullscreen', label: 'Pantalla completa' }, { role: 'toggleDevTools', label: 'Herramientas de desarrollo' }] }
  ]));
  powerSaveBlocker.start('prevent-app-suspension');
  abrir();
  try { puente = require(path.join(dir, 'puente.js')); puente.iniciar(decir); } catch (e) { console.error('puente:', e.message); }
  setTimeout(revisar, 6000); setInterval(revisar, 6 * 3600e3);
});
