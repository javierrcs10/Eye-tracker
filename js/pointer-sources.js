(function (ns) {
  'use strict';
  const { Config, Filters } = ns;

  /**
   * Common interface for pointer sources (Strategy pattern):
   *   start(): Promise, stop(), onPoint(cb), status()
   * The rest of the app doesn't need to know whether the point comes from
   * the webcam or the mouse.
   */
  class BaseSource {
    constructor() { this._listeners = []; this.samples = 0; this.last = null; }
    onPoint(cb) { this._listeners.push(cb); }
    _emit(x, y) { this.samples++; this.last = { x, y }; this._listeners.forEach((cb) => cb({ x, y })); }
  }

  /** Gaze estimated with WebGazer, plus filtering to reduce jitter. */
  class GazeTracker extends BaseSource {
    constructor() {
      super();
      this.started = false;     // begin() has already been called
      this.paused = false;
      this.calibrated = false;
      this.error = null;
      this._mx = new Filters.Median(Config.MEDIAN_WINDOW); this._my = new Filters.Median(Config.MEDIAN_WINDOW);
      this._fx = new Filters.OneEuro(Config.ONE_EURO); this._fy = new Filters.OneEuro(Config.ONE_EURO);
      this._ready = null;
      this.offset = { x: 0, y: 0 };   // drift correction (px), set by the Re-center button
      this.head = null;               // current head pose (derived from the eyes in the video)
      this.headBase = null;           // head pose at calibration time
    }

    /** First call starts WebGazer; later calls only resume it if it was paused. */
    async start() {
      const wg = window.webgazer;
      if (!wg) throw new Error('WebGazer did not load (check vendor/webgazer.js).');
      if (this.started) {
        if (this.paused) { await wg.resume(); this.paused = false; }
        return this._ready;
      }
      this.started = true;
      wg.params.faceMeshSolutionPath = Config.WEBGAZER_SOLUTION_PATH;
      wg.setRegression('ridge')
        .setGazeListener((d) => this._handle(d))
        .saveDataAcrossSessions(false);
      wg.showVideoPreview(true).showPredictionPoints(false);
      this._ready = Promise.resolve(wg.begin()).then(() => {
        if (wg.setVideoViewerSize) wg.setVideoViewerSize(Config.PREVIEW_W, Config.PREVIEW_H);
      }).catch((e) => { this.started = false; this.error = e.message; throw e; });
      return this._ready;
    }

    stop() {
      if (this.started && !this.paused) { window.webgazer.pause(); this.paused = true; [this._mx, this._my, this._fx, this._fy].forEach((f) => f.reset()); }
    }

    showPreview(on) { if (this.started) window.webgazer.showVideoPreview(on); }

    /** Clears what the model has learned so calibration starts clean. */
    async resetCalibration() {
      this.calibrated = false; this.offset = { x: 0, y: 0 };
      if (this.started) await window.webgazer.clearData();
    }

    /** Trains the model with a known point (used during calibration). */
    addCalibrationSample(x, y) {
      if (window.webgazer && window.webgazer.recordScreenPosition) {
        window.webgazer.recordScreenPosition(x, y, 'click');
      }
    }

    _handle(d) {
      if (!d) return;                       // WebGazer sends null when it can't see the face
      const t = performance.now();          // median (outliers) first, then One Euro (jitter)
      this._trackHead(d.eyeFeatures);
      this._emit(this._fx.filter(this._mx.push(d.x), t) + this.offset.x, this._fy.filter(this._my.push(d.y), t) + this.offset.y);
    }

    /** Head pose = midpoint and distance between the two eyes detected in the video. */
    _trackHead(f) {
      if (!f || !f.left || !f.right) return;
      const c = (e) => [e.imagex + e.width / 2, e.imagey + e.height / 2];
      const [lx, ly] = c(f.left), [rx, ry] = c(f.right);
      const p = { cx: (lx + rx) / 2, cy: (ly + ry) / 2, d: Math.hypot(rx - lx, ry - ly) };
      if (!p.d) return;
      const h = this.head;
      this.head = h ? { cx: h.cx + 0.2 * (p.cx - h.cx), cy: h.cy + 0.2 * (p.cy - h.cy), d: h.d + 0.2 * (p.d - h.d) } : p;
    }

    markHeadBaseline() { this.headBase = this.head && { ...this.head }; }

    /** Head movement relative to calibration, in inter-eye distances (null if no data). */
    headDrift() {
      const h = this.head, b = this.headBase;
      if (!h || !b) return null;
      return Math.max(Math.hypot(h.cx - b.cx, h.cy - b.cy) / b.d, Math.abs(h.d / b.d - 1));
    }

    status() {
      return { lib: !!window.webgazer, started: this.started, samples: this.samples, last: this.last, error: this.error };
    }
  }

  /** The mouse acts as the "gaze": useful for debugging dwell without a webcam. */
  class MouseSource extends BaseSource {
    constructor() { super(); this._h = (e) => this._emit(e.clientX, e.clientY); }
    async start() { document.addEventListener('mousemove', this._h); }
    stop() { document.removeEventListener('mousemove', this._h); }
    status() { return { lib: true, started: true, samples: this.samples, last: this.last, error: null }; }
  }

  ns.GazeTracker = GazeTracker;
  ns.MouseSource = MouseSource;
})(window.EyeType = window.EyeType || {});