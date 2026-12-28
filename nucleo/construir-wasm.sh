#!/bin/bash
# Genera motor/fx.js (el núcleo en WebAssembly + el AudioWorklet). Requiere clang y lld.
set -e; cd "$(dirname "$0")"; T=$(mktemp)
clang++ --target=wasm32 -O3 -std=c++17 -nostdlib -fno-builtin -fno-exceptions -Wl,--no-entry -Wl,--strip-all -o "$T" wasm.cpp
{ echo "// Generado por nucleo/construir-wasm.sh: no editar a mano."; echo "const WASM='$(base64 -w0 "$T")';"; cat worklet.js; } > ../motor/fx.js; rm "$T"; wc -c ../motor/fx.js
