#!/bin/bash
# Compila la inserción de audio para Apple Silicon e Intel.
set -e; cd "$(dirname "$0")"; mkdir -p ../dist-nativo
clang++ -std=c++17 -O3 -ffast-math -fno-finite-math-only -fobjc-arc -mmacosx-version-min=12.0 -arch arm64 -arch x86_64 -framework Foundation -framework AppKit -framework CoreAudio insercion.mm -o ../dist-nativo/insercion
codesign -s - --force ../dist-nativo/insercion; lipo -info ../dist-nativo/insercion
