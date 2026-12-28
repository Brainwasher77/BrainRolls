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

| Fila | Pads |
|---|---|
| 1 | Kick, Snare, Clap, Hi-hat |
| 2 | Pitch, Perc, Noise, Riser |
| 3 | Velocidad: 1, 1/2, 1/4, 1/8 de beat |
| 4 | Echo, Reverb, Crush, BUILD |

Teclado: `1 2 3 4 / Q W E R / A S D F / Z X C V`. Con un controlador MIDI: Configuración → Conectar controlador → Asistente de mapeo.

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
- `app/`: ventana, permisos y actualizador. Si cambia, sube `APP` en `app/actualizar.js` y `app` en `motor/version.json`: pedirá reinstalar.
- **Publicar:** cambia `version` y `notas` en `motor/version.json` y súbelo a `main`. GitHub prueba, arma los instaladores y publica.

Copyright © 2026 @BRAINWASHERDJ. Todos los derechos reservados. Ver [LICENSE](LICENSE).
