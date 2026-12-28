#!/bin/bash
# Instala BrainRolls en Mac:
#   curl -fsSL https://raw.githubusercontent.com/Brainwasher77/BrainRolls/main/instalar.sh | bash
set -euo pipefail
[ "$(uname)" = Darwin ] || { echo "En Windows descarga BrainRolls-Windows.exe de la página de Releases."; exit 1; }
A=x64; [ "$(sysctl -n hw.optional.arm64 2>/dev/null || true)" = 1 ] && A=arm64
URL="${BRAINROLLS_ZIP:-https://github.com/Brainwasher77/BrainRolls/releases/latest/download/BrainRolls-Mac-$A.zip}"
D=/Applications; [ -w "$D" ] || { D="$HOME/Applications"; mkdir -p "$D"; }
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
echo "Bajando BrainRolls…"
curl -fL# "$URL" -o "$T/app.zip"
ditto -xk "$T/app.zip" "$T"
codesign --verify --deep --strict "$T/BrainRolls.app"
osascript -e 'if application id "com.brainwasher77.brainrolls" is running then tell application id "com.brainwasher77.brainrolls" to quit' >/dev/null 2>&1 || true
sleep 1
rm -rf "$D/BrainRolls.app"
mv "$T/BrainRolls.app" "$D/"
echo "Listo: $D/BrainRolls.app"
open "$D/BrainRolls.app"
