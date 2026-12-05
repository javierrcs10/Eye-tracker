(function (ns) {
  'use strict';
  /** App constants. Tweak the experiment here, not in the logic. */
  ns.Config = Object.freeze({
    MODES: Object.freeze({ EYE: 'eye', MOUSE_DWELL: 'mouse-dwell', MOUSE_CLICK: 'mouse-click' }),
    DWELL_OPTIONS_MS: [600, 1000, 1500, 2000],
    KEY_SIZES_PX: Object.freeze({ Small: 48, Medium: 64, Large: 84, 'Extra large': 110 }),
    DEFAULT_DWELL_MS: 1000,
    DEFAULT_KEY_PX: 64,
    MEDIAN_WINDOW: 5,         // rolling median applied first (removes sudden jumps)
    ONE_EURO: Object.freeze({ minCutoff: 0.5, beta: 0.01, dCutoff: 1 }),  // lower minCutoff = smoother
    SNAP_RADIUS_FACTOR: 1.0,  // gaze snaps to keys within 1x their height
    SWITCH_MARGIN: 0.7,       // to switch keys, the new one must be 30% closer
    LEAK_DECAY: 2,            // dwell progress drains 2x faster than it fills
    HEAD_DRIFT_WARN: 0.15,    // head movement (in inter-eye distances) that triggers a warning
    HEAD_DRIFT_LIMIT: 0.3,    // above this, selection is blocked until re-centering
    RECENTER_POINT: [50, 50],
    GROUPS: ['abcde', 'fghij', 'klmno', 'pqrst', 'uvwxyz'],
    ACCURACY_POINTS: [[20, 20], [80, 20], [50, 50], [20, 80], [80, 80]],
    COOLDOWN_MS: 400,         // pause after a key is selected
    WEBGAZER_SOLUTION_PATH: './vendor/mediapipe/face_mesh',
    PREVIEW_W: 200,           // camera preview size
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
      'I think that I would like to use this system frequently',
      'I found the system unnecessarily complex',
      'I thought the system was easy to use',
      'I think that I would need technical support to be able to use this system',
      'I found the various functions in this system were well integrated',
      'I thought there was too much inconsistency in this system',
      'I would imagine that most people would learn to use this system very quickly',
      'I found the system very cumbersome to use',
      'I felt very confident using the system',
      'I needed to learn a lot of things before I could get going with this system'
    ]
  });
})(window.EyeType = window.EyeType || {});