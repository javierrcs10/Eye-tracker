(function (ns) {
  'use strict';
  const { Config, Utils, Metrics, GazeTracker, MouseSource, DwellSelector, VirtualKeyboard, Calibration, AccuracyTest, DriftCorrection, Experiment } = ns;
  const $ = (id) => document.getElementById(id);

  // ---------- State and components ----------
  const gaze = new GazeTracker();
  const mouse = new MouseSource();
  const surveys = [];
  const accuracyRows = [];
  let source = null;

  const keyboard = new VirtualKeyboard($('kb'), (value) => experiment.press(value));
  const calibration = new Calibration($('cal'), gaze);
  const experiment = new Experiment({ onChange: renderTrial, onTrialEnd, onBlockEnd, beforeTrial });

  // Re-center the gaze before each sentence (only if enabled and the camera is running)
  async function beforeTrial() {
    if (!$('autoRecenter').checked || $('mode').value !== Config.MODES.EYE || !gaze.started || gaze.paused) return;
    await new DriftCorrection($('cal'), gaze).run();
    gaze.markHeadBaseline();
    keyboard.setLayout($('layout').value); // back to the first level of the grouped keyboard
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

  // ---------- View ----------
  function renderTrial(t, i, total) {
    $('out').value = t.typed;
    $('target').innerHTML = [...t.target].map((ch, k) =>
      `<span class="${k < t.typed.length ? (t.typed[k] === ch ? 'ok' : 'bad') : ''}">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
    $('status').textContent = `Sentence ${i + 1}/${total}. Type it and finish with "Send".`;
  }

  function conditions() {
    return { participant: $('pid').value.trim() || 'P00', mode: $('mode').value, layout: $('layout').value, dwell_ms: +$('dwell').value, key_px: +$('keySize').value };
  }

  function onTrialEnd() {
    const c = conditions();
    const rows = experiment.results.filter((r) => r.participant === c.participant && r.mode === c.mode && r.layout === c.layout && r.dwell_ms === c.dwell_ms && r.key_px === c.key_px);
    const s = Metrics.summarize(rows);
    $('status').textContent = `Current condition (${s.n} sentences): ${s.wpm} WPM | error ${s.error}% | accuracy ${s.accuracy}%`;
    $('out').value = '';
  }

  function onBlockEnd() { $('target').textContent = 'Block finished. Fill in the SUS survey and export the CSV.'; }

  // ---------- Pointer source by mode ----------
  async function setMode() {
    const mode = $('mode').value;
    const next = mode === Config.MODES.EYE ? gaze : mode === Config.MODES.MOUSE_DWELL ? mouse : null;
    dwell.reset();
    $('dot').hidden = true;
    keyboard.setClickEnabled(mode === Config.MODES.MOUSE_CLICK);
    if (next !== source) {
      if (source) source.stop();
      source = next;
      // The webcam only starts from "Calibrate"; the mouse works right away
      if (source && (source !== gaze || gaze.started)) await source.start();
    }
  }

  function onPoint({ x, y }) {
    const dot = $('dot');
    dot.hidden = false; dot.style.left = `${x}px`; dot.style.top = `${y}px`;
    const moved = source === gaze && (gaze.headDrift() ?? 0) > Config.HEAD_DRIFT_LIMIT;
    dot.classList.toggle('warn', moved);
    if (moved || !$('cal').hidden) { dwell.reset(); return; } // head moved, or calibration screen is open
    dwell.update(x, y);
  }
  gaze.onPoint((p) => { if (source === gaze) onPoint(p); });
  mouse.onPoint((p) => { if (source === mouse) onPoint(p); });

  async function ensureGaze() {
    $('dCam').textContent = 'starting... (allow camera access)';
    try { await gaze.start(); $('dCam').textContent = 'active'; gaze.showPreview($('showCam').checked); }
    catch (e) { $('dCam').textContent = `ERROR: ${e.message}`; $('status').textContent = `Could not start the camera: ${e.message}`; throw e; }
  }

  // ---------- Events ----------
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
    $('status').textContent = 'Calibration complete. Move your gaze across the keyboard and check that the red dot follows it. If not, recalibrate.';
  });

  $('btnRecenter').addEventListener('click', async () => {
    if (!gaze.started || gaze.paused) { alert('Press "Calibrate" first.'); return; }
    const ok = await new DriftCorrection($('cal'), gaze).run();
    gaze.markHeadBaseline();
    $('status').textContent = ok ? `Re-centered (correction: ${Math.round(gaze.offset.x)}, ${Math.round(gaze.offset.y)} px)` : 'No gaze data received. Recalibrate.';
  });

  $('btnAcc').addEventListener('click', async () => {
    if (!gaze.started || gaze.paused) { alert('Press "Calibrate" first.'); return; }
    const r = await new AccuracyTest($('cal'), gaze).run();
    if (r.mean_error_px === null) { $('status').textContent = 'No gaze data received. Recalibrate.'; return; }
    const e = r.mean_error_px, need = Math.ceil(2 * e);
    accuracyRows.push({ ...conditions(), mean_error_px: e, p1_px: r.per_point_px[0], p2_px: r.per_point_px[1], p3_px: r.per_point_px[2], p4_px: r.per_point_px[3], p5_px: r.per_point_px[4] });
    $('status').textContent = `Mean gaze error: ${e} px, so keys should be at least ${need} px. ` +
      (need <= 110 ? 'QWERTY is viable.' : 'QWERTY is too small: use the grouped keyboard with large keys.');
  });

  $('showCam').addEventListener('change', (e) => gaze.showPreview(e.target.checked));

  $('btnStart').addEventListener('click', () => {
    if ($('mode').value === Config.MODES.EYE && !gaze.started) { alert('Press "Calibrate" first to turn on the camera.'); return; }
    experiment.startBlock(conditions());
    if ($('mode').value === Config.MODES.EYE && !gaze.calibrated) $('status').textContent += ' Warning: not calibrated, accuracy will be low.';
  });

  $('btnCsv').addEventListener('click', () => {
    const p = conditions().participant;
    if (experiment.results.length) Utils.download(`results_${p}.csv`, Utils.toCsv(experiment.results));
    if (surveys.length) Utils.download(`survey_${p}.csv`, Utils.toCsv(surveys));
    if (accuracyRows.length) Utils.download(`accuracy_${p}.csv`, Utils.toCsv(accuracyRows));
    if (!experiment.results.length && !surveys.length && !accuracyRows.length) alert('No data yet.');
  });

  // ---------- SUS survey ----------
  $('susQuestions').innerHTML = Config.SUS_QUESTIONS.map((q, i) =>
    `<div class="q"><span>${i + 1}. ${q}</span><select id="sus${i}">${[1, 2, 3, 4, 5].map((n) => `<option ${n === 3 ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`).join('');
  $('btnSus').addEventListener('click', () => $('susDialog').showModal());
  $('susDialog').addEventListener('close', () => {
    if ($('susDialog').returnValue !== 'ok') return;
    const answers = Config.SUS_QUESTIONS.map((_, i) => +$(`sus${i}`).value);
    const score = Metrics.susScore(answers);
    surveys.push({ ...conditions(), sus_score: score, fatigue_1_7: +$('fatigue').value });
    $('status').textContent = `SUS saved: ${score}/100`;
  });

  // ---------- Diagnostics panel ----------
  setInterval(() => {
    const s = gaze.status();
    $('dLib').textContent = s.lib ? 'loaded' : 'NOT loaded';
    $('dN').textContent = s.samples;
    $('dPos').textContent = s.last ? `${Math.round(s.last.x)}, ${Math.round(s.last.y)}` : '-';
    const dr = gaze.headDrift(), lim = Config.HEAD_DRIFT_LIMIT, warn = Config.HEAD_DRIFT_WARN;
    $('dHead').textContent = dr === null ? 'no reference (calibrate)' : dr > lim ? 'moved: selection blocked, press Re-center or return to your original position'
      : dr > warn ? 'slightly moved' : 'stable';
    if (location.protocol === 'file:') $('dCam').textContent = 'opened via file://, use a local server (see README)';
  }, 500);

  // ---------- Init ----------
  Config.DWELL_OPTIONS_MS.forEach((ms) => $('dwell').add(new Option(ms, ms, false, ms === Config.DEFAULT_DWELL_MS)));
  Object.entries(Config.KEY_SIZES_PX).forEach(([name, px]) => $('keySize').add(new Option(name, px, false, px === Config.DEFAULT_KEY_PX)));
  keyboard.setSize(Config.DEFAULT_KEY_PX);
  setMode();
})(window.EyeType);