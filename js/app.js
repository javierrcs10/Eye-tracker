(function (ns) {
  'use strict';
  const { Config, Utils, Metrics, GazeTracker, MouseSource, DwellSelector, VirtualKeyboard, Calibration, AccuracyTest, DriftCorrection, Experiment } = ns;
  const $ = (id) => document.getElementById(id);

  // ---------- Estado y componentes ----------
  const gaze = new GazeTracker();
  const mouse = new MouseSource();
  const surveys = [];
  const accuracyRows = [];
  let source = null;

  const keyboard = new VirtualKeyboard($('kb'), (value) => experiment.press(value));
  const calibration = new Calibration($('cal'), gaze);
  const experiment = new Experiment({ onChange: renderTrial, onTrialEnd, onBlockEnd, beforeTrial });

  /** Recentrado automático antes de cada frase (si está activado y hay cámara). */
  async function beforeTrial() {
    if (!$('autoRecenter').checked || $('mode').value !== Config.MODES.EYE || !gaze.started || gaze.paused) return;
    await new DriftCorrection($('cal'), gaze).run();
    gaze.markHeadBaseline();
    keyboard.setLayout($('layout').value);                 // vuelve al nivel 1 del teclado por grupos
    dwell.reset();
  }
  const dwell = new DwellSelector({
    resolve: (x, y, current) => keyboard.nearestKey(x, y, current),
    getDwellMs: () => +$('dwell').value,
    onProgress: (k, p) => keyboard.setProgress(k, p),
    onSelect: (k) => keyboard.activate(k),
    cooldownMs: Config.COOLDOWN_MS,
    decay: Config.LEAK_DECAY
  });

  // ---------- Vista ----------
  function renderTrial(t, i, total) {
    $('out').value = t.typed;
    $('target').innerHTML = [...t.target].map((ch, k) =>
      `<span class="${k < t.typed.length ? (t.typed[k] === ch ? 'ok' : 'bad') : ''}">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
    $('status').textContent = `Frase ${i + 1}/${total}. Escribe y termina con «enviar».`;
  }
  function conditions() {
    return { participant: $('pid').value.trim() || 'P00', mode: $('mode').value, layout: $('layout').value, dwell_ms: +$('dwell').value, key_px: +$('keySize').value };
  }
  function onTrialEnd() {
    const c = conditions();
    const rows = experiment.results.filter((r) => r.participant === c.participant && r.mode === c.mode && r.layout === c.layout && r.dwell_ms === c.dwell_ms && r.key_px === c.key_px);
    const s = Metrics.summarize(rows);
    $('status').textContent = `Condición actual (${s.n} frases): ${s.wpm} WPM · error ${s.error}% · precisión ${s.accuracy}%`;
    $('out').value = '';
  }
  function onBlockEnd() { $('target').textContent = 'Bloque terminado ✔ Rellena la encuesta SUS y exporta el CSV.'; }

  // ---------- Fuente de puntero según el modo ----------
  async function setMode() {
    const mode = $('mode').value;
    const next = mode === Config.MODES.EYE ? gaze : mode === Config.MODES.MOUSE_DWELL ? mouse : null;
    dwell.reset();
    $('dot').hidden = true;
    keyboard.setClickEnabled(mode === Config.MODES.MOUSE_CLICK);
    if (next !== source) {
      if (source) source.stop();
      source = next;
      // La webcam solo se activa desde «Calibrar»; el ratón arranca al instante.
      if (source && (source !== gaze || gaze.started)) await source.start();
    }
  }
  function onPoint({ x, y }) {
    const dot = $('dot');
    dot.hidden = false; dot.style.left = `${x}px`; dot.style.top = `${y}px`;
    const moved = source === gaze && (gaze.headDrift() ?? 0) > Config.HEAD_DRIFT_LIMIT;
    dot.classList.toggle('warn', moved);
    if (moved || !$('cal').hidden) { dwell.reset(); return; }   // cabeza movida o pantalla de calibración
    dwell.update(x, y);
  }
  gaze.onPoint((p) => { if (source === gaze) onPoint(p); });
  mouse.onPoint((p) => { if (source === mouse) onPoint(p); });

  async function ensureGaze() {
    $('dCam').textContent = 'iniciando… (permite la cámara)';
    try { await gaze.start(); $('dCam').textContent = 'activa'; gaze.showPreview($('showCam').checked); }
    catch (e) { $('dCam').textContent = `ERROR: ${e.message}`; $('status').textContent = `No se pudo iniciar la cámara: ${e.message}`; throw e; }
  }

  // ---------- Eventos ----------
  $('mode').addEventListener('change', setMode);
  $('layout').addEventListener('change', (e) => { keyboard.setLayout(e.target.value); dwell.reset(); });
  $('keySize').addEventListener('change', (e) => keyboard.setSize(+e.target.value));
  $('btnCal').addEventListener('click', async () => {
    try { await ensureGaze(); } catch { return; }
    $('mode').value = Config.MODES.EYE; await setMode();
    await gaze.resetCalibration();
    await calibration.run();
    gaze.calibrated = true;
    gaze.markHeadBaseline();
    $('status').textContent = 'Calibración completa ✔ Mueve la mirada por el teclado y comprueba que el punto rojo te sigue. Si no, recalibra.';
  });
  $('btnRecenter').addEventListener('click', async () => {
    if (!gaze.started || gaze.paused) { alert('Primero pulsa «Calibrar».'); return; }
    const ok = await new DriftCorrection($('cal'), gaze).run();
    gaze.markHeadBaseline();
    $('status').textContent = ok ? `Recentrado ✔ (corrección: ${Math.round(gaze.offset.x)}, ${Math.round(gaze.offset.y)} px)` : 'No llegaron datos de mirada. Recalibra.';
  });
  $('btnAcc').addEventListener('click', async () => {
    if (!gaze.started || gaze.paused) { alert('Primero pulsa «Calibrar».'); return; }
    const r = await new AccuracyTest($('cal'), gaze).run();
    if (r.mean_error_px === null) { $('status').textContent = 'No se recibieron datos de mirada. Recalibra.'; return; }
    const e = r.mean_error_px, need = Math.ceil(2 * e);
    accuracyRows.push({ ...conditions(), mean_error_px: e, p1_px: r.per_point_px[0], p2_px: r.per_point_px[1], p3_px: r.per_point_px[2], p4_px: r.per_point_px[3], p5_px: r.per_point_px[4] });
    $('status').textContent = `Error medio de la mirada: ${e} px → teclas de ≥ ${need} px. ` +
      (need <= 110 ? 'QWERTY es viable.' : 'QWERTY es demasiado pequeño: usa el teclado «Por grupos» con teclas grandes.');
  });
  $('showCam').addEventListener('change', (e) => gaze.showPreview(e.target.checked));
  $('btnStart').addEventListener('click', () => {
    if ($('mode').value === Config.MODES.EYE && !gaze.started) { alert('Primero pulsa «Calibrar» para activar la cámara.'); return; }
    experiment.startBlock(conditions());
    if ($('mode').value === Config.MODES.EYE && !gaze.calibrated) $('status').textContent += ' ⚠️ Sin calibrar: la precisión será baja.';
  });
  $('btnCsv').addEventListener('click', () => {
    const p = conditions().participant;
    if (experiment.results.length) Utils.download(`resultados_${p}.csv`, Utils.toCsv(experiment.results));
    if (surveys.length) Utils.download(`encuesta_${p}.csv`, Utils.toCsv(surveys));
    if (accuracyRows.length) Utils.download(`precision_${p}.csv`, Utils.toCsv(accuracyRows));
    if (!experiment.results.length && !surveys.length && !accuracyRows.length) alert('Aún no hay datos.');
  });

  // ---------- Encuesta SUS ----------
  $('susQuestions').innerHTML = Config.SUS_QUESTIONS.map((q, i) =>
    `<div class="q"><span>${i + 1}. ${q}</span><select id="sus${i}">${[1, 2, 3, 4, 5].map((n) => `<option ${n === 3 ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`).join('');
  $('btnSus').addEventListener('click', () => $('susDialog').showModal());
  $('susDialog').addEventListener('close', () => {
    if ($('susDialog').returnValue !== 'ok') return;
    const answers = Config.SUS_QUESTIONS.map((_, i) => +$(`sus${i}`).value);
    const score = Metrics.susScore(answers);
    surveys.push({ ...conditions(), sus_score: score, fatigue_1_7: +$('fatigue').value });
    $('status').textContent = `SUS guardado: ${score}/100`;
  });

  // ---------- Diagnóstico ----------
  setInterval(() => {
    const s = gaze.status();
    $('dLib').textContent = s.lib ? '✅ cargada' : '❌ NO cargada';
    $('dN').textContent = s.samples;
    $('dPos').textContent = s.last ? `${Math.round(s.last.x)}, ${Math.round(s.last.y)}` : '–';
    const dr = gaze.headDrift(), lim = Config.HEAD_DRIFT_LIMIT, warn = Config.HEAD_DRIFT_WARN;
    $('dHead').textContent = dr === null ? 'sin referencia (calibra)' : dr > lim ? '⚠️ movida: selección bloqueada, pulsa Recentrar o vuelve a la posición'
      : dr > warn ? '⚠️ algo movida' : '✅ estable';
    if (location.protocol === 'file:') $('dCam').textContent = '⚠️ abierto con file:// → usa un servidor (ver README)';
  }, 500);

  // ---------- Inicio ----------
  Config.DWELL_OPTIONS_MS.forEach((ms) => $('dwell').add(new Option(ms, ms, false, ms === Config.DEFAULT_DWELL_MS)));
  Object.entries(Config.KEY_SIZES_PX).forEach(([name, px]) => $('keySize').add(new Option(name, px, false, px === Config.DEFAULT_KEY_PX)));
  keyboard.setSize(Config.DEFAULT_KEY_PX);
  setMode();
})(window.EyeType);
