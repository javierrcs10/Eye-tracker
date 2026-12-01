(function (ns) {
  'use strict';
  const { Config } = ns;

  /** Teclado virtual con dos disposiciones: QWERTY y "por grupos" (2 pasos, teclas grandes). */
  class VirtualKeyboard {
    constructor(container, onPress) {
      this.container = container; this.onPress = onPress;
      this.layout = 'qwerty'; this.group = null; this.clickEnabled = false;
      this.render();
    }

    setLayout(layout) {
      this.layout = layout; this.group = null;
      this.container.classList.toggle('grouped', layout === 'grouped');
      this.render();
    }

    render() {
      this.container.innerHTML = '';
      const row = (keys) => {
        const r = document.createElement('div'); r.className = 'row';
        keys.forEach((k) => r.appendChild(this._key(...k)));
        this.container.appendChild(r);
      };
      const bottom = [['⌫', 'BACK', 'mid'], ['espacio', ' ', 'wide'], ['↵ enviar', 'ENTER', 'mid']];
      const groupKey = (g) => [[...g].join(' '), `GROUP:${g}`, 'grp'];
      if (this.layout === 'qwerty') {
        Config.KEY_ROWS.forEach((r) => row([...r].map((c) => [c, c, ''])));
        row(bottom);
      } else if (this.group === null) {
        row(Config.GROUPS.slice(0, 3).map(groupKey));
        row(Config.GROUPS.slice(3).map(groupKey));
        row(bottom);
      } else {
        row([...this.group].map((c) => [c, c, '']));
        row([['← volver', 'UP', 'mid']]);
      }
      this.setClickEnabled(this.clickEnabled);
    }

    _key(label, value, cls) {
      const k = document.createElement('div');
      k.className = `key ${cls}`.trim(); k.textContent = label; k.dataset.value = value;
      k.addEventListener('click', () => { if (this.clickEnabled) this.activate(k); });
      return k;
    }

    /** Punto único de entrada para clic y dwell: navega grupos o emite la pulsación. */
    activate(el) {
      const v = el.dataset.value;
      if (v.startsWith('GROUP:')) { this.group = v.slice(6); this.render(); return; }
      if (v === 'UP') { this.group = null; this.render(); return; }
      this.flash(el);
      this.onPress(v, el);
      if (this.layout === 'grouped' && this.group !== null) { this.group = null; this.render(); }
    }

    /**
     * Tecla más cercana al punto de mirada (imán): acepta puntos fuera de la tecla
     * hasta SNAP_RADIUS_FACTOR × alto de tecla, y solo cambia de tecla si la nueva
     * está claramente más cerca (histéresis).
     */
    nearestKey(x, y, current) {
      const keys = this.container.querySelectorAll('.key');
      if (!keys.length) return null;
      const radius = Config.SNAP_RADIUS_FACTOR * keys[0].getBoundingClientRect().height;
      let best = null, bd = Infinity, cd = Infinity;
      keys.forEach((k) => {
        const r = k.getBoundingClientRect();
        const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
        if (k === current) cd = d;
        if (d < bd) { bd = d; best = k; }
      });
      if (bd > radius) return null;
      if (current && cd <= radius && best !== current && bd >= Config.SWITCH_MARGIN * cd) return current;
      return best;
    }

    setProgress(key, p) { key.style.setProperty('--p', p); }
    flash(key) { key.classList.add('flash'); setTimeout(() => key.classList.remove('flash'), 200); }
    setSize(px) { document.documentElement.style.setProperty('--key', `${px}px`); }
    setClickEnabled(on) {
      this.clickEnabled = on;
      this.container.querySelectorAll('.key').forEach((k) => k.classList.toggle('clickable', on));
    }
  }
  ns.VirtualKeyboard = VirtualKeyboard;
})(window.EyeType = window.EyeType || {});
