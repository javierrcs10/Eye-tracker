(function (ns) {
  'use strict';
  const { Config } = ns;

  /** Calibración de 9 puntos: el usuario mira y hace clic N veces en cada uno. */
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
            if (clicks >= Config.CLICKS_PER_POINT) return;   // ya completado
            const r = p.getBoundingClientRect();
            this.tracker.addCalibrationSample(r.left + r.width / 2, r.top + r.height / 2);
            clicks++;
            p.textContent = Config.CLICKS_PER_POINT - clicks;
            if (clicks === Config.CLICKS_PER_POINT) {
              p.classList.add('done'); p.textContent = '✓';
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

  /** Mide el error real de la mirada (px) sobre 5 puntos, sin clics. */
  class AccuracyTest {
    constructor(overlay, source) { this.overlay = overlay; this.source = source; }

    async run() {
      const o = this.overlay, hint = o.querySelector('p'), prev = hint.textContent;
      hint.textContent = 'Prueba de precisión: mira fijamente cada punto (sin hacer clic).';
      o.querySelectorAll('.cal-point').forEach((n) => n.remove());
      o.hidden = false;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const errors = [];
      for (const [px, py] of Config.ACCURACY_POINTS) {
        const p = document.createElement('div');
        p.className = 'cal-point'; p.style.left = `${px}%`; p.style.top = `${py}%`;
        o.appendChild(p);
        const r = p.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        await wait(1200);                                   // tiempo para que la mirada llegue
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
   * Recentrado: el usuario mira un punto conocido 1,2 s; la diferencia entre
   * dónde cree el sistema que mira y dónde está el punto se resta de ahí en adelante.
   * Corrige la deriva por pequeños movimientos de cabeza sin repetir la calibración.
   */
  class DriftCorrection {
    constructor(overlay, source) { this.overlay = overlay; this.source = source; }

    async run() {
      const o = this.overlay, hint = o.querySelector('p'), prev = hint.textContent;
      hint.textContent = 'Recentrando: mira el punto y mantén la cabeza en su posición.';
      o.querySelectorAll('.cal-point').forEach((n) => n.remove());
      o.hidden = false;
      const [px, py] = Config.RECENTER_POINT;
      const p = document.createElement('div');
      p.className = 'cal-point'; p.style.left = `${px}%`; p.style.top = `${py}%`;
      o.appendChild(p);
      const r = p.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      await wait(1200);                                    // la mirada llega al punto
      const xs = [], ys = [], s0 = this.source.samples;
      const id = setInterval(() => { const l = this.source.last; if (l) { xs.push(l.x); ys.push(l.y); } }, 50);
      await wait(1200);
      clearInterval(id); p.remove(); o.hidden = true; hint.textContent = prev;
      if (this.source.samples - s0 < 5 || xs.length < 5) return false;   // no llegaron datos nuevos
      const med = (a) => [...a].sort((m, n) => m - n)[a.length >> 1];
      this.source.offset.x += cx - med(xs);                // residual: last ya incluye el offset anterior
      this.source.offset.y += cy - med(ys);
      return true;
    }
  }
  ns.DriftCorrection = DriftCorrection;
})(window.EyeType = window.EyeType || {});
