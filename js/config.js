(function (ns) {
  'use strict';
  /** Constantes de la aplicación. Cambia aquí el experimento, no en la lógica. */
  ns.Config = Object.freeze({
    MODES: Object.freeze({ EYE: 'eye', MOUSE_DWELL: 'mouse-dwell', MOUSE_CLICK: 'mouse-click' }),
    DWELL_OPTIONS_MS: [600, 1000, 1500, 2000],
    KEY_SIZES_PX: Object.freeze({ Pequeña: 48, Media: 64, Grande: 84, 'Extra grande': 110 }),
    DEFAULT_DWELL_MS: 1000,
    DEFAULT_KEY_PX: 64,
    MEDIAN_WINDOW: 5,         // mediana móvil previa (quita saltos bruscos)
    ONE_EURO: Object.freeze({ minCutoff: 0.5, beta: 0.01, dCutoff: 1 }),  // menos minCutoff = más suave
    SNAP_RADIUS_FACTOR: 1.0,  // la mirada "imanta" teclas hasta 1× su alto de distancia
    SWITCH_MARGIN: 0.7,       // para cambiar de tecla, la nueva debe estar 30 % más cerca
    LEAK_DECAY: 2,            // el progreso de dwell baja 2× más rápido de lo que sube
    HEAD_DRIFT_WARN: 0.15,    // movimiento de cabeza (en distancias entre ojos) que avisa
    HEAD_DRIFT_LIMIT: 0.3,    // por encima se bloquea la selección hasta recentrar
    RECENTER_POINT: [50, 50],
    GROUPS: ['abcde', 'fghij', 'klmno', 'pqrst', 'uvwxyz'],
    ACCURACY_POINTS: [[20, 20], [80, 20], [50, 50], [20, 80], [80, 80]],
    COOLDOWN_MS: 400,         // pausa tras seleccionar una tecla
    WEBGAZER_SOLUTION_PATH: './vendor/mediapipe/face_mesh',
    PREVIEW_W: 200,           // tamaño de la vista previa de la cámara
    PREVIEW_H: 150,
    CALIBRATION_POINTS: [[8,10],[50,10],[92,10],[29,30],[71,30],[8,50],[50,50],[92,50],[29,70],[71,70],[8,90],[50,90],[92,90]],
    CLICKS_PER_POINT: 5,
    KEY_ROWS: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
    PHRASES_PER_BLOCK: 5,
    PHRASES: [
      'my watch fell in the water', 'the cat is on the mat', 'please keep still',
      'good morning to you', 'i can see the stars', 'we love to play games',
      'time to go home', 'open the door please', 'thank you very much', 'have a nice day'
    ],
    SUS_QUESTIONS: [
      'Creo que me gustaría usar este sistema con frecuencia',
      'Encontré el sistema innecesariamente complejo',
      'Pensé que el sistema era fácil de usar',
      'Creo que necesitaría ayuda técnica para usarlo',
      'Las funciones estaban bien integradas',
      'Hubo demasiada inconsistencia en el sistema',
      'La mayoría de la gente aprendería a usarlo rápidamente',
      'Me pareció muy incómodo de usar',
      'Me sentí muy seguro usando el sistema',
      'Necesité aprender muchas cosas antes de usarlo'
    ]
  });
})(window.EyeType = window.EyeType || {});
