(function (ns) {
  'use strict';
  /** Rolling median: drops sudden jumps (outliers) coming from WebGazer. */
  class Median {
    constructor(n) { this.n = n; this.buf = []; }
    push(v) {
      this.buf.push(v);
      if (this.buf.length > this.n) this.buf.shift();
      const s = [...this.buf].sort((a, b) => a - b);
      return s[s.length >> 1];
    }
    reset() { this.buf = []; }
  }

  /**
   * One Euro filter (Casiez et al., 2012): smooths heavily when the gaze is
   * steady (fixation) and barely at all when it moves fast (saccade), so it
   * adds no noticeable lag.
   */
  class OneEuro {
    constructor({ minCutoff, beta, dCutoff }) { Object.assign(this, { minCutoff, beta, dCutoff }); this.reset(); }
    reset() { this.x = null; this.dx = 0; this.t = 0; }
    _alpha(cutoff, dt) { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); }
    filter(v, tMs) {
      if (this.x === null) { this.x = v; this.t = tMs; return v; }
      const dt = Math.max((tMs - this.t) / 1000, 0.001);
      this.t = tMs;
      this.dx += this._alpha(this.dCutoff, dt) * ((v - this.x) / dt - this.dx);
      this.x += this._alpha(this.minCutoff + this.beta * Math.abs(this.dx), dt) * (v - this.x);
      return this.x;
    }
  }
  ns.Filters = { Median, OneEuro };
})(window.EyeType = window.EyeType || {});