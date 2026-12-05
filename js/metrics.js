(function (ns) {
  'use strict';
  const { Utils } = ns;
  /** Metric calculations. Pure functions, easy to test. */
  ns.Metrics = {
    /** Key that should be pressed next to stay on track with the target phrase. */
    expectedKey(target, typed) {
      if (!target.startsWith(typed)) return 'BACK';
      return typed.length < target.length ? target[typed.length] : 'ENTER';
    },
    /** Metrics for one phrase. startMs/endMs are in milliseconds. */
    trial({ target, typed, startMs, endMs, presses, correct }) {
      const secs = Math.max((endMs - startMs) / 1000, 0.001);
      const wpm = typed.length > 1 ? (typed.length - 1) / 5 / (secs / 60) : 0;
      const errorPct = (100 * Utils.levenshtein(target, typed)) / Math.max(target.length, typed.length, 1);
      return {
        target, typed,
        time_s: +secs.toFixed(2),
        wpm: +wpm.toFixed(2),
        error_rate_pct: +errorPct.toFixed(1),
        presses,
        correct_presses: correct,
        selection_acc_pct: +((100 * correct) / Math.max(presses, 1)).toFixed(1)
      };
    },
    /** SUS score (0-100) from 10 answers on a 1-5 scale. */
    susScore(answers) {
      const sum = answers.reduce((s, v, i) => s + (i % 2 === 0 ? v - 1 : 5 - v), 0);
      return sum * 2.5;
    },
    summarize(rows) {
      const avg = (k) => +Utils.mean(rows.map((r) => r[k])).toFixed(1);
      return { n: rows.length, wpm: avg('wpm'), error: avg('error_rate_pct'), accuracy: avg('selection_acc_pct') };
    }
  };
})(window.EyeType = window.EyeType || {});