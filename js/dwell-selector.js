(function (ns) {
  'use strict';
  /**
   * Dwell selection with a leaky bucket: progress fills while you look at a
   * key and drains (faster) when you look away, instead of resetting to 0.
   * This way gaze jitter doesn't cancel a selection.
   * It knows nothing about the DOM: it takes resolve(x, y, current), onProgress and onSelect.
   */
  class DwellSelector {
    constructor({ resolve, getDwellMs, onProgress, onSelect, cooldownMs, decay }) {
      Object.assign(this, { resolve, getDwellMs, onProgress, onSelect, cooldownMs, decay });
      this.reset();
    }

    reset() {
      if (this.current) this.onProgress(this.current, 0);
      this.current = null; this.acc = 0; this.last = 0; this.cooldownUntil = 0;
    }

    update(x, y, now = performance.now()) {
      const dt = this.last ? Math.min(now - this.last, 150) : 0;
      this.last = now;
      if (now < this.cooldownUntil) return;

      const target = this.resolve(x, y, this.current);
      if (target && target === this.current) {
        this.acc += dt;
      } else {
        this.acc -= dt * this.decay;
        if (this.acc <= 0) { // old progress is used up: switch keys
          if (this.current) this.onProgress(this.current, 0);
          this.current = target; this.acc = 0;
        }
      }
      if (!this.current) return;

      const p = Math.min(1, this.acc / this.getDwellMs());
      this.onProgress(this.current, p);
      if (p >= 1) {
        const k = this.current;
        this.current = null; this.acc = 0; this.cooldownUntil = now + this.cooldownMs;
        this.onProgress(k, 0);
        this.onSelect(k);
      }
    }
  }
  ns.DwellSelector = DwellSelector;
})(window.EyeType = window.EyeType || {});