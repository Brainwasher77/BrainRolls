// Ventana que imita las ondas de rekordbox, para probar sin rekordbox: npx electron pruebas/rekordbox-falso
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.whenReady().then(() => { const w = new BrowserWindow({ width: 1800, height: 700, x: 0, y: 0, useContentSize: true, title: 'rekordbox', webPreferences: { backgroundThrottling: false } }); w.on('page-title-updated', e => e.preventDefault()); w.loadFile(__dirname + '/index.html'); });
