(function (ns) {
  'use strict';
  /**
   * Selección por permanencia con "cubo con fuga": el progreso sube mientras
   * miras la tecla y baja (más rápido) si te desvías, en vez de reiniciarse a 0.
   * Así el temblor de la mirada no cancela la selección.
   * No conoce el DOM: recibe resolve(x, y, actual), onProgress y onSelect.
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
        if (this.acc <= 0) {                       // el progreso anterior se agotó: cambia de tecla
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
