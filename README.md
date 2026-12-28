# BrainRolls
**By @BRAINWASHERDJ**

Rolls y efectos en tiempo, al lado de rekordbox. Sigue el BPM real del deck, con el pitch de la consola incluido, en Mac y Windows.

## Instalar

**Mac** (pega esto en Terminal):

```
curl -fsSL https://raw.githubusercontent.com/Brainwasher77/BrainRolls/main/instalar.sh | bash
```

**Windows:** descarga `BrainRolls-Windows.exe` de [Releases](https://github.com/Brainwasher77/BrainRolls/releases/latest). Si Windows avisa: «Más información» → «Ejecutar de todas formas».

La app no está firmada con cuenta de desarrollador de Apple ni de Microsoft. Si usas el `.dmg`, macOS avisa la primera vez: Ajustes del Sistema → Privacidad y seguridad → «Abrir igualmente».

## Conectar rekordbox

1. Abre rekordbox en modo **Performance**, con las ondas horizontales arriba y una canción analizada. No hace falta prender LINK.
2. Abre BrainRolls y permite **Grabación de pantalla** en Ajustes del Sistema → Privacidad y seguridad. Vuelve a abrir BrainRolls.
3. Dale play. Debe decir «rekordbox, con pitch».

BrainRolls mira la ventana de rekordbox: los triángulos rojos de la onda marcan el primer tiempo y la línea del centro es lo que suena. El tempo sale del BPM que muestra el plato, exacto y con el pitch; si no lo alcanza a leer, lo calcula con la onda. No graba, no guarda ni envía nada, y no modifica rekordbox.

- **Dos canciones a la vez:** sigue la que venía sonando y cambia cuando esa se detiene. También puedes elegir la onda en Configuración.
- **Si suena corrido:** −5 ms / +5 ms. Se ajusta una vez y queda guardado.
- **Si no encuentra la onda:** aleja el zoom hasta ver al menos dos triángulos rojos, y no tapes ni minimices rekordbox.
- La grilla de la canción debe estar bien: BrainRolls sigue la grilla.

## Tocar

| Zona | Qué hace |
|---|---|
| **Escena, subida** | BPF Echo, Echo, Noise, Spiral y Reverb: suman sobre la canción |
| **Escena, bajada** | HPF Echo, LPF Echo, Crush Echo, Spiral y Reverb: la van quitando |
| **Bandas** | Low, Mid y Hi por separado: Aislar, Quitar / Sumar, Trans / Roll, Gate / Drive |
| **Pads** | Kick, Snare, Clap, Hi-hat, Pitch, Perc, Noise y Riser, a 1, 1/2, 1/4 y 1/8. BUILD acelera solo |
| **Salida** | Freno de vinilo, Eco y Back spin: mantén oprimido y suelta en el 1. La canción vuelve limpia |

Escoge un efecto de Escena y gira **Intensidad**. Teclado: pads `1 2 3 4 Q W E R`, velocidad `A S D F`, build `Z`, salida `X C V`, escena `5`–`9` y `T Y U I O`, intensidad con las flechas.

### Efectos sobre la canción (Mac, macOS 14.2 o más nuevo)

1. Pon a sonar una canción en rekordbox y oprime **Poner efectos a la canción**.
2. macOS pide permiso para grabar el audio del sistema: acéptalo.
3. Cuando diga «Efectos sobre la canción», ya están conectados.

BrainRolls toma el audio de rekordbox antes de que salga, lo procesa y lo devuelve por el mismo equipo y los mismos canales. No instala drivers. Si BrainRolls se cierra, rekordbox vuelve a sonar directo. Al conectar o quitar puede haber un corte muy corto: hazlo antes de empezar a tocar. En Windows los efectos actúan solo sobre los pads.

Controlador MIDI: Configuración → Conectar controlador → Asistente de mapeo.

## Actualizaciones

Busca versiones nuevas al abrir y cada 6 horas. Las baja sola y se aplican al reiniciar la app. Si una versión nueva no abre, vuelve a la que traía.

## Desarrollo

```
npm install
npm start                               # abre la app
npm test                                # pruebas
npx electron pruebas/rekordbox-falso    # ventana que imita a rekordbox
```

- `motor/`: interfaz, sonido y lectura de la onda. Es lo que se actualiza solo.
- `nucleo/`: los efectos, en C++. `nucleo/construir-wasm.sh` genera `motor/fx.js`.
- `nativo/`: lleva el audio de rekordbox a los efectos en Mac.
- `app/`: ventana, permisos y actualizador. Si cambia, sube `APP` en `app/actualizar.js` y `app` en `motor/version.json`: pedirá reinstalar.
- **Publicar:** cambia `version` y `notas` en `motor/version.json` y súbelo a `main`. GitHub prueba, arma los instaladores y publica.

Copyright © 2026 @BRAINWASHERDJ. Todos los derechos reservados. Ver [LICENSE](LICENSE).
