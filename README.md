# EyeType – Eye-Controlled Virtual Keyboard

Web prototype (JavaScript + WebGazer.js 3.5.3) for typing with your eyes using *dwell*, without special hardware.
Team: Javier Ramirez · Mohammed Djebbi

## Run
The webcam and WebGazer’s WASM models **do not work with `file://`**; you must serve the folder via `http://localhost` or https.

- Windows: `cd` to this folder and `py -m http.server 8000` → open `http://localhost:8000` in Chrome.
- If you can’t run anything locally: drag the entire folder to https://app.netlify.com/drop (this generates an https URL with a camera).
- Everything is local (`vendor/`); it doesn’t rely on CDNs.

## Usage
1. **Calibrate** (enable the camera; click 5 times on each of the 9 points while looking at them).
2. **Start block** (5 random sentences; end each one with “↵ send”).
3. **SUS survey** + fatigue, and **Export CSV**.
*Mouse simulates gaze* mode allows you to test dwell time without a camera; *Mouse with click* is the baseline.

Translated with DeepL.com (free version)

## Architecture
| File | Responsibility |
|---|---|
| `js/config.js` | Experiment constants and parameters |
| `js/utils.js` | Pure helpers (Levenshtein, CSV, shuffle) |
| `js/metrics.js` | WPM, error (MSD), selection accuracy, SUS (pure, testable) |
| `js/pointer-sources.js` | `GazeTracker` (WebGazer + smoothing) and `MouseSource`, same interface |
| `js/dwell-selector.js` | Dwell-based selection logic (no DOM) |
| `js/keyboard.js` | Keyboard view |
| `js/calibration.js` | 9-point calibration |
| `js/experiment.js` | Phrases, keystrokes, and results (no DOM) |
| `js/app.js` | Connects the modules and the interface |

Classic scripts with the `window.EyeType` namespace (no ES modules) to avoid CORS blocks from `file://`.

## Metrics (CSV)
`wpm = (characters-1)/5 / minutes` · `error_rate_pct` = Levenshtein/maximum length · `selection_acc_pct` = correct keystrokes/total · `sus_score` 0-100 · `fatigue_1_7`.

## Suggested Experimental Design
Variables: mode (eyes vs. mouse), dwell (600/1000/1500/2000 ms), key size (48/64/84 px).
5–7 participants, counterbalanced order, minimum of 5 sentences per condition, descriptive statistics.

## Common Issues
- “Diagnostics” panel on the page: shows whether WebGazer has loaded, whether the camera is active, and how many predictions are coming in.
- No red dot: mode must be *Eyes*; calibrate first; ensure good frontal lighting; keep your head still.
- Errors of 100–200 px are normal with a webcam: use large keys and a dwell time of ≥ 1000 ms.

## Head Movement (Known Limitation)
WebGazer estimates gaze based on the *appearance* of the eye in the image, not using infrared, so moving your head shifts the estimate. Mitigations included:
- **Head Detector**: compares the position of the eyes in the video with that from calibration. If there is significant movement, the dot turns orange and selection is blocked.
- **Refocus** (2.4 s): look at a central point to correct drift without recalibrating. Use the **“Refocus before each sentence”** option to do this automatically.
- Recommended protocol: use a headrest or rest your head; position the monitor at eye level; calibrate based on the participant’s actual posture.
- In the report: document that accuracy depends on head stability; this is a result, not a failure.
