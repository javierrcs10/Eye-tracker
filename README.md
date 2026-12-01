# EyeType – teclado virtual controlado con la mirada

Prototipo web (JavaScript + WebGazer.js 3.5.3) para escribir con los ojos mediante *dwell*, sin hardware especial.
Equipo: Javier Ramirez · Mohammed Djebbi

## Ejecutar
La webcam y los modelos WASM de WebGazer **no funcionan con `file://`**; hay que servir la carpeta por `http://localhost` o https.

- Windows: `cd` a esta carpeta y `py -m http.server 8000` → abrir `http://localhost:8000` en Chrome.
- Sin poder ejecutar nada local: arrastrar la carpeta completa a https://app.netlify.com/drop (da una URL https con cámara).
- Todo es local (`vendor/`), no depende de CDNs.

## Uso
1. **Calibrar** (permite la cámara; 5 clics en cada uno de los 9 puntos mirándolos).
2. **Iniciar bloque** (5 frases aleatorias; termina cada una con «↵ enviar»).
3. **Encuesta SUS** + fatiga, y **Exportar CSV**.
Modo *Ratón simula mirada* permite probar el dwell sin cámara; *Ratón con clic* es la línea base.

## Arquitectura
| Archivo | Responsabilidad |
|---|---|
| `js/config.js` | Constantes y parámetros del experimento |
| `js/utils.js` | Helpers puros (Levenshtein, CSV, shuffle) |
| `js/metrics.js` | WPM, error (MSD), precisión de selección, SUS (puro, testeable) |
| `js/pointer-sources.js` | `GazeTracker` (WebGazer + suavizado) y `MouseSource`, misma interfaz |
| `js/dwell-selector.js` | Lógica de selección por permanencia (sin DOM) |
| `js/keyboard.js` | Vista del teclado |
| `js/calibration.js` | Calibración de 9 puntos |
| `js/experiment.js` | Frases, pulsaciones y resultados (sin DOM) |
| `js/app.js` | Conecta los módulos y la interfaz |

Scripts clásicos con espacio de nombres `window.EyeType` (sin módulos ES) para evitar los bloqueos CORS de `file://`.

## Métricas (CSV)
`wpm = (caracteres-1)/5 / minutos` · `error_rate_pct` = Levenshtein/longitud máxima · `selection_acc_pct` = pulsaciones correctas/total · `sus_score` 0-100 · `fatigue_1_7`.

## Diseño experimental sugerido
Variables: modo (ojos vs ratón), dwell (600/1000/1500/2000 ms), tamaño de tecla (48/64/84 px).
5-7 participantes, orden contrabalanceado, mínimo 5 frases por condición, estadística descriptiva.

## Problemas frecuentes
- Panel «Diagnóstico» en la página: muestra si WebGazer cargó, si la cámara está activa y cuántas predicciones llegan.
- Sin punto rojo: modo debe ser *Ojos*, calibrar primero, buena luz frontal, cabeza quieta.
- Errores de 100-200 px son normales con webcam: usa teclas grandes y dwell ≥ 1000 ms.

## Movimiento de cabeza (limitación conocida)
WebGazer estima la mirada a partir de la *apariencia* del ojo en la imagen, no con infrarrojos, así que mover la cabeza desplaza la estimación. Mitigaciones incluidas:
- **Detector de cabeza**: compara la posición de los ojos en el vídeo con la de la calibración. Si se mueve mucho, el punto se pone naranja y se bloquea la selección.
- **Recentrar** (2,4 s): mira un punto central y se corrige la deriva sin recalibrar. Opción **«Recentrar antes de cada frase»** para hacerlo automáticamente.
- Protocolo recomendado: apoyacabezas o cabeza apoyada, monitor a la altura de los ojos, calibrar con la postura real del participante.
- En el informe: documentar que la precisión depende de la estabilidad de la cabeza; es un resultado, no un fallo.
