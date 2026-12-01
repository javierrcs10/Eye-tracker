(function (ns) {
  'use strict';
  /** Funciones puras de apoyo, sin acceso al DOM salvo download(). */
  ns.Utils = {
    levenshtein(a, b) {
      let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
      for (let i = 1; i <= a.length; i++) {
        const cur = [i];
        for (let j = 1; j <= b.length; j++) {
          cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        prev = cur;
      }
      return prev[b.length];
    },
    shuffle(items) {
      const a = [...items];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    mean: (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0),
    toCsv(rows) {
      if (!rows.length) return '';
      const cols = Object.keys(rows[0]);
      const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
      return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
    },
    download(filename, text) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    }
  };
})(window.EyeType = window.EyeType || {});
