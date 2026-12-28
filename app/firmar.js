// macOS guarda los permisos (pantalla, audio) según la identidad de la app. Sin cuenta de desarrollador esa
// identidad cambia en cada versión y el permiso se pierde. Aquí se fija por identificador para que se conserve.
const { execFileSync } = require('child_process'), path = require('path');
exports.default = async c => {
  if (c.electronPlatformName !== 'darwin') return;
  const id = c.packager.appInfo.id, a = path.join(c.appOutDir, c.packager.appInfo.productFilename + '.app');
  execFileSync('codesign', ['--force', '--sign', '-', '--identifier', id, '--preserve-metadata=entitlements,flags', `-r=designated => identifier "${id}"`, a], { stdio: 'inherit' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', a], { stdio: 'inherit' });
};
