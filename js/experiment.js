(function (ns) {
  'use strict';
  const { Config, Utils, Metrics } = ns;

  /** Lógica del experimento: frases, pulsaciones y resultados. Sin DOM. */
  class Experiment {
    /** handlers: { onChange(trial, i, total), onTrialEnd(row), onBlockEnd() } */
    constructor(handlers) {
      this.h = handlers; this.results = []; this.trial = null; this.block = []; this.index = 0;
    }

    get active() { return this.trial !== null; }

    startBlock(conditions) {
      this.conditions = conditions;
      this.block = Utils.shuffle(Config.PHRASES).slice(0, Config.PHRASES_PER_BLOCK);
      this.index = 0;
      this._beginTrial();
    }

    press(value) {
      const t = this.trial;
      if (!t) return;
      if (t.startMs === null) t.startMs = performance.now();
      t.presses++;
      if (value === Metrics.expectedKey(t.target, t.typed)) t.correct++;
      if (value === 'ENTER') return this._finishTrial();
      t.typed = value === 'BACK' ? t.typed.slice(0, -1) : t.typed + value;
      this.h.onChange(t, this.index, this.block.length);
    }

    async _beginTrial() {
      this.trial = null;                                   // mientras espera, se ignoran pulsaciones
      if (this.h.beforeTrial) await this.h.beforeTrial();
      this.trial = { target: this.block[this.index], typed: '', startMs: null, presses: 0, correct: 0 };
      this.h.onChange(this.trial, this.index, this.block.length);
    }

    _finishTrial() {
      const t = this.trial;
      const row = { ...this.conditions, phrase: this.index + 1,
        ...Metrics.trial({ ...t, startMs: t.startMs ?? performance.now(), endMs: performance.now() }) };
      this.results.push(row);
      this.trial = null; this.index++;
      this.h.onTrialEnd(row);
      if (this.index < this.block.length) this._beginTrial(); else this.h.onBlockEnd();
    }
  }
  ns.Experiment = Experiment;
})(window.EyeType = window.EyeType || {});
