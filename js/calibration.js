(function (ns) {
  'use strict';
  const { Config } = ns;

  /** 9-point calibration: the user looks at each point and clicks it N times. */
  class Calibration {
    constructor(overlay, tracker) { this.overlay = overlay; this.tracker = tracker; }

    run() {
      return new Promise((resolve) => {
        this.overlay.querySelectorAll('.cal-point').forEach((n) => n.remove());
        this.overlay.hidden = false;
        let done = 0;
        Config.CALIBRATION_POINTS.forEach(([px, py]) => {
          const p = document.createElement('div');
          p.className = 'cal-point';
          p.style.left = `${px}%`; p.style.top = `${py}%`;
          let clicks = 0;
          p.textContent = Config.CLICKS_PER_POINT;
          p.addEventListener('click', () => {
            if (clicks >= Config.CLICKS_PER_POINT) return; // point already finished
            const r = p.getBoundingClientRect();
            this.tracker.addCalibrationSample(r.left + r.width / 2, r.top + r.height / 2);
            clicks++;
            p.textContent = Config.CLICKS_PER_POINT - clicks;
            if (clicks === Config.CLICKS_PER_POINT) {
              p.classList.add('done'); p.textContent = '\u2713';
              if (++done === Config.CALIBRATION_POINTS.length) {
                setTimeout(() => { this.overlay.hidden = true; resolve(); }, 400);
              }
            }
          });
          this.overlay.appendChild(p);
        });
      });
    }
  }
  ns.Calibration = Calibration;
})(window.EyeType = window.EyeType || {});

(function (ns) {
  'use strict';
  const { Config, Utils } = ns;

  /** Measures the actual gaze error (px) over 5 points, no clicks needed. */
  class AccuracyTest {
    constructor(overlay, source) { this.overlay = overlay; this.source = source; }

    async run() {
      const o = this.overlay, hint = o.querySelector('p'), prev = hint.textContent;
      hint.textContent = 'Accuracy test: stare at each point (do not click).';
      o.querySelectorAll('.cal-point').forEach((n) => n.remove());
      o.hidden = false;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const errors = [];
      for (const [px, py] of Config.ACCURACY_POINTS) {
        const p = document.createElement('div');
        p.className = 'cal-point'; p.style.left = `${px}%`; p.style.top = `${py}%`;
        o.appendChild(p);
        const r = p.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        await wait(1200); // give the gaze time to settle on the point
        const ds = [];
        const id = setInterval(() => { const l = this.source.last; if (l) ds.push(Math.hypot(l.x - cx, l.y - cy)); }, 50);
        await wait(1000);
        clearInterval(id); p.remove();
        errors.push(ds.length >= 5 ? Utils.mean(ds) : NaN);
      }
      o.hidden = true; hint.textContent = prev;
      const ok = errors.filter(Number.isFinite);
      return { mean_error_px: ok.length ? Math.round(Utils.mean(ok)) : null, per_point_px: errors.map((e) => (Number.isFinite(e) ? Math.round(e) : null)) };
    }
  }
  ns.AccuracyTest = AccuracyTest;
})(window.EyeType = window.EyeType || {});

(function (ns) {
  'use strict';
  const { Config } = ns;

  /**
   * Re-centering: the user looks at a known point for 1.2 s. The difference
   * between where the system thinks they are looking and where the point is
   * gets applied as an offset from then on. This fixes drift caused by small
   * head movements without redoing the full calibration.
   */
  class DriftCorrection {
    constructor(overlay, source) { this.overlay = overlay; this.source = source; }

    async run() {
      const o = this.overlay, hint = o.querySelector('p'), prev = hint.textContent;
      hint.textContent = 'Re-centering: look at the point and keep your head still.';
      o.querySelectorAll('.cal-point').forEach((n) => n.remove());
      o.hidden = false;
      const [px, py] = Config.RECENTER_POINT;
      const p = document.createElement('div');
      p.className = 'cal-point'; p.style.left = `${px}%`; p.style.top = `${py}%`;
      o.appendChild(p);
      const r = p.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      await wait(1200); // let the gaze reach the point
      const xs = [], ys = [], s0 = this.source.samples;
      const id = setInterval(() => { const l = this.source.last; if (l) { xs.push(l.x); ys.push(l.y); } }, 50);
      await wait(1200);
      clearInterval(id); p.remove(); o.hidden = true; hint.textContent = prev;
      if (this.source.samples - s0 < 5 || xs.length < 5) return false; // no new data came in
      const med = (a) => [...a].sort((m, n) => m - n)[a.length >> 1];
      this.source.offset.x += cx - med(xs); // residual: last already includes the previous offset
      this.source.offset.y += cy - med(ys);
      return true;
    }
  }
  ns.DriftCorrection = DriftCorrection;
})(window.EyeType = window.EyeType || {});