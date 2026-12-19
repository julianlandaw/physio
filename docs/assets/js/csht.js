/* Copyright (c) 2026 Julian W. Landaw | SPDX-License-Identifier: MIT */

'use strict';
const DRUG_PRESETS = PHYSIO_DRUG_REGISTRY.drugs.map((d) => ({
  drug: d.id,
  ...d.microconstants,
  V1_mL_per_kg: d.pk.Vd1,
  'ke0_min^-1': d.pk.ke0,
}));
function prettyDrugName(s) {
  return PHYSIO_DRUG_REGISTRY.drugs.find((d) => d.id === s)?.label || s;
}
function setInputValue(id, value) {
  const el = document.getElementById(id);
  if (el && value !== null && value !== undefined && Number.isFinite(Number(value)))
    el.value = Number(value)
      .toPrecision(10)
      .replace(/(?:\.0+|(?:(\.\d*?)0+))$/, '$1');
}
function populateDrugDropdown() {
  const sel = document.getElementById('drugPreset');
  if (!sel) return;
  DRUG_PRESETS.forEach((d, i) => {
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = prettyDrugName(d.drug);
    sel.appendChild(opt);
  });
}
function applyDrugPreset(index) {
  const details = document.getElementById('presetDetails');
  if (index === '' || index === null || index === undefined) {
    if (details) details.textContent = '';
    return;
  }
  const d = DRUG_PRESETS[Number(index)];
  if (!d) return;
  ['k10', 'k12', 'k21', 'k13', 'k31'].forEach((k) => setInputValue(k, d[k]));
  const extra = [];
  if (d.V1_mL_per_kg !== null && d.V1_mL_per_kg !== undefined)
    extra.push(`V1 ${Number(d.V1_mL_per_kg).toPrecision(6)} mL/kg`);
  if (d['ke0_min^-1'] !== null && d['ke0_min^-1'] !== undefined)
    extra.push(`ke0 ${Number(d['ke0_min^-1']).toPrecision(6)} min⁻¹`);
  if (details)
    details.textContent = `${prettyDrugName(d.drug)} preset${extra.length ? ' — ' + extra.join(' · ') : ''}.`;
  const st = document.getElementById('status');
  if (st) st.textContent = 'Preset loaded. Choose Compute curves to update plots.';
}

const byId = (id) => document.getElementById(id);
const color = (token) => getComputedStyle(document.documentElement).getPropertyValue(token);
const slider = byId('inspectDuration');
const margins = {
  heatmap: { l: 56, r: 68, t: 27, b: 45 },
  curves: { l: 56, r: 20, t: 25, b: 42 },
};
// Keep the two marker positions in the same coordinates used to plot each canvas.
const markerY = {};
const choices = document.querySelectorAll('[data-duration]');
let minutes = 60,
  baseline = null;
function startExample() {
  const query = new URLSearchParams(location.search);
  const preset = DRUG_PRESETS.findIndex((d) => d.drug === query.get('drug'));
  if (preset >= 0) {
    byId('drugPreset').value = String(preset);
    applyDrugPreset(preset);
  }
  const requested = Number(query.get('minutes'));
  if (Number.isFinite(requested) && requested > 0) minutes = requested;
  compute();
}
function resetInspector() {
  slider.disabled = byId('pin').disabled = true;
  for (const choice of choices) choice.disabled = true;
  byId('durationLabel').textContent = byId('halfLabel').querySelector('strong').textContent = '—';
  for (const marker of document.querySelectorAll('.surface i')) marker.hidden = true;
}
function setupInspector() {
  const { tmin, tmax } = lastResult.o;
  slider.min = tmin;
  slider.max = tmax;
  slider.disabled = byId('pin').disabled = false;
  for (const choice of choices) {
    const value = Number(choice.dataset.duration);
    choice.disabled = value < tmin || value > tmax;
  }
  slider.value = minutes;
  updateInspector();
}
function updateInspector() {
  if (!lastResult) return;
  const { o, p } = lastResult;
  minutes = slider.valueAsNumber;
  const duration = +minutes.toPrecision(4) + ' min';
  byId('durationLabel').textContent = duration;
  slider.setAttribute('aria-valuetext', duration);
  const output = byId('halfLabel').querySelector('strong');
  let half;
  try {
    half = Csht.cst(minutes, p, 0.5);
    output.textContent = +half.toPrecision(4) + ' min';
    byId('pin').disabled = false;
  } catch {
    output.textContent = 'Unavailable';
    byId('pin').disabled = true;
  }
  for (const choice of choices)
    choice.setAttribute('aria-pressed', String(minutes === Number(choice.dataset.duration)));
  const fraction = (minutes - o.tmin) / (o.tmax - o.tmin);
  for (const [id, m] of Object.entries(margins)) {
    const canvas = byId(id),
      mark = canvas.nextElementSibling;
    mark.hidden = false;
    mark.style.left = m.l + fraction * (canvas.clientWidth - m.l - m.r) + 'px';
    mark.style.top = m.t + 'px';
    mark.style.bottom = m.b + 'px';
    const y = markerY[id](half);
    mark.classList.toggle(
      'has-point',
      Number.isFinite(y) && y >= m.t && y <= canvas.clientHeight - m.b,
    );
    mark.style.setProperty('--point-y', y - m.t + 'px');
  }
}
slider.oninput = updateInspector;
byId('allCurves').onchange = () => {
  if (lastResult) {
    drawCurves(lastResult);
    updateInspector();
  }
};
for (const choice of choices)
  choice.onclick = () => {
    slider.value = choice.dataset.duration;
    updateInspector();
  };
for (const [id, m] of Object.entries(margins)) {
  byId(id).onclick = (event) => {
    if (!lastResult) return;
    const { tmin, tmax } = lastResult.o;
    const fraction = (event.offsetX - m.l) / (event.currentTarget.clientWidth - m.l - m.r);
    if (fraction < 0 || fraction > 1) return;
    slider.value = tmin + fraction * (tmax - tmin);
    updateInspector();
  };
}
byId('pin').onclick = () => {
  if (!lastResult) return;
  const { T, csht, o } = lastResult;
  baseline = { T, csht };
  byId('clearPin').hidden = byId('pinned').hidden = false;
  byId('pinned').textContent =
    `Pinned · ${prettyDrugName(o.source)} · ${byId('durationLabel').textContent} infusion · ${byId('halfLabel').textContent}. Dashed line shows the saved 50% curve within the current axes.`;
  drawCurves(lastResult);
  updateInspector();
};
byId('clearPin').onclick = () => {
  baseline = null;
  byId('clearPin').hidden = byId('pinned').hidden = true;
  if (lastResult) {
    drawCurves(lastResult);
    updateInspector();
  }
};
function repaint() {
  if (lastResult) {
    drawCurves(lastResult);
    drawHeatmap(lastResult);
  }
}
document.addEventListener('physio:theme', repaint);
document.fonts.ready.then(repaint);

let lastResult = null;
function sizeCanvas(id) {
  const canvas = document.getElementById(id),
    W = canvas.clientWidth,
    H = canvas.clientHeight,
    dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, W, H };
}
function val(id) {
  return document.getElementById(id).valueAsNumber;
}
function inputs() {
  let p = {
      k10: val('k10'),
      k12: val('k12'),
      k21: val('k21'),
      k13: val('k13'),
      k31: val('k31'),
      rate: val('rate'),
    },
    o = {
      tmin: val('tmin'),
      tmax: val('tmax'),
      npoints: val('npoints'),
      taupoints: val('taupoints'),
      lossstep: val('lossstep'),
      maxloss: val('maxloss'),
      yscale: document.getElementById('yscale').value,
      cmap: document.getElementById('cmap').value,
    };

  Csht.validate(p, o);
  const preset = PHYSIO_DRUG_REGISTRY.drugs[document.getElementById('drugPreset').value];
  o.source = preset?.id || 'custom';
  return { p, o };
}
let revision = 0,
  worker;
const actions = ['downloadTimes', 'downloadSurface', 'downloadHeatmap', 'showTable'].map((id) =>
  document.getElementById(id),
);
const statusText = document.getElementById('status');
function invalidate() {
  revision++;
  worker?.terminate();
  worker = null;
  lastResult = null;
  resetInspector();
  actions.forEach((button) => (button.disabled = true));
  document.getElementById('tableBox').classList.remove('show');
  document.getElementById('tableWrap').replaceChildren();
  for (const canvas of document.querySelectorAll('canvas'))
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  statusText.textContent = 'Choose Compute curves to update results.';
}
function compute() {
  invalidate();
  const current = revision;
  function receive({ result, progress, error }) {
    if (current !== revision) return;
    if (progress) {
      statusText.textContent = progress;
      return;
    }
    worker?.terminate();
    worker = null;
    if (error) {
      statusText.textContent = 'Error: ' + error;
      return;
    }
    drawHeatmap(result);
    drawCurves(result);
    renderTable(result);
    lastResult = result;
    setupInspector();
    actions.forEach((button) => (button.disabled = false));
    statusText.textContent = 'Done.';
  }
  try {
    const data = inputs();
    statusText.textContent = 'Computing decrement times…';
    if (location.protocol !== 'file:' && window.Worker && data.o.npoints > 20) {
      worker = new Worker('../assets/js/csht_worker.js');
      worker.onmessage = (event) => receive(event.data);
      worker.onerror = () => receive({ error: 'Worker failed to load.' });
      worker.postMessage(data);
    } else {
      Csht.calculate(data, async (progress) => {
        if (current !== revision) throw Error('Canceled');
        receive({ progress });
        await new Promise((resolve) => setTimeout(resolve, 0));
      })
        .then((result) => receive({ result }))
        .catch((error) => receive({ error: error.message }));
    }
  } catch (error) {
    receive({ error: error.message });
  }
}
function interp(stops, t) {
  let x = t * (stops.length - 1),
    i = Math.min(stops.length - 2, Math.floor(x)),
    u = x - i;
  return [0, 1, 2].map((c) => Math.round(stops[i][c] * (1 - u) + stops[i + 1][c] * u));
}
function cmap(v, a, b, name) {
  let t = a === b ? 0.5 : Math.max(0, Math.min(1, (v - a) / (b - a)));
  if (name === 'gray') {
    let c = Math.round(255 * t);
    return [c, c, c];
  }
  if (name === 'viridis')
    return interp(
      [
        [68, 1, 84],
        [59, 82, 139],
        [33, 145, 140],
        [94, 201, 98],
        [253, 231, 37],
      ],
      t,
    );
  if (name === 'bluered')
    return interp(
      [
        [35, 76, 204],
        [245, 245, 245],
        [190, 24, 38],
      ],
      t,
    );
  return interp(
    [
      [49, 54, 149],
      [255, 255, 255],
      [165, 0, 38],
    ],
    t,
  );
}
function ticks(a, b, n = 5) {
  let raw = (b - a) / (n - 1),
    pow = Math.pow(10, Math.floor(Math.log10(raw))),
    err = raw / pow,
    step = (err >= 5 ? 5 : err >= 2 ? 2 : 1) * pow,
    start = Math.ceil(a / step) * step,
    out = [];
  for (let i = 0; i < 4 * n && start + i * step <= b; i++) out.push(start + i * step);
  return out;
}
function drawDurationTicks(ctx, T, width, y, xMap) {
  const positions = ticks(T[0], T.at(-1), width < 480 ? 3 : 5);
  const step = positions[1] - positions[0];
  // Choose precision from the interval, even when durations exceed 10 min.
  const digits = step > 0 ? Math.max(0, Math.ceil(-Math.log10(step) - 1e-8)) : 0;
  let right = -Infinity;
  for (const time of positions) {
    const text = time.toFixed(Math.min(digits, 100));
    const x = xMap(time);
    const half = ctx.measureText(text).width / 2;
    if (x - half < right + 6) continue;
    ctx.fillText(text, x, y);
    right = x + half;
  }
}
function drawHeatmap(r) {
  let { ctx, W, H } = sizeCanvas('heatmap'),
    m = margins.heatmap,
    pw = W - m.l - m.r,
    ph = H - m.t - m.b,
    { T, tau, Z, o } = r,
    vmin = 0,
    vmax = 100,
    yLog = o.yscale === 'log',
    tauPos = tau.filter((x) => x > 0),
    yMin = yLog ? Math.min(...tauPos) : 0,
    yMax = Math.max(...tau);
  ctx.fillStyle = color('--panel');
  ctx.fillRect(0, 0, W, H);
  let xMap = (x) => m.l + ((x - T[0]) / (T.at(-1) - T[0])) * pw,
    yMap = (y) => {
      let yy = yLog ? Math.log10(Math.max(y, yMin)) : y,
        a = yLog ? Math.log10(yMin) : 0,
        b = yLog ? Math.log10(yMax) : yMax;
      return m.t + ph - ((yy - a) / (b - a)) * ph;
    };
  markerY.heatmap = yMap;
  for (let i = 0; i < tau.length - 1; i++) {
    if (yLog && tau[i] <= 0) continue;
    for (let j = 0; j < T.length - 1; j++) {
      let rgb = cmap(Z[i][j], vmin, vmax, o.cmap);
      ctx.fillStyle = `rgb(${rgb})`;
      let x = xMap(T[j]),
        x2 = xMap(T[j + 1]),
        y = yMap(tau[i]),
        y2 = yMap(tau[i + 1]);
      ctx.fillRect(
        x,
        Math.min(y, y2),
        Math.max(1, x2 - x + 0.5),
        Math.max(1, Math.abs(y2 - y) + 0.5),
      );
    }
  }
  ctx.strokeStyle = color('--ink');
  ctx.strokeRect(m.l, m.t, pw, ph);
  ctx.fillStyle = color('--ink');
  ctx.font = '12px Plex, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Infusion duration T (min)', m.l + pw / 2, H - 12);
  ctx.save();
  ctx.translate(17, m.t + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('Time after stop (min)', 0, 0);
  ctx.restore();
  drawDurationTicks(ctx, T, W, H - 28, xMap);
  ctx.textAlign = 'right';
  let yt = yLog ? ticks(Math.log10(yMin), Math.log10(yMax)).map((v) => 10 ** v) : ticks(0, yMax, 5);
  for (let y of yt) ctx.fillText(String(+y.toPrecision(3)), m.l - 7, yMap(y) + 4);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  r.csht.forEach((v, j) => (j ? ctx.lineTo(xMap(T[j]), yMap(v)) : ctx.moveTo(xMap(T[j]), yMap(v))));
  ctx.stroke();
  ctx.strokeStyle = '#132e39';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  r.csht.forEach((v, j) => (j ? ctx.lineTo(xMap(T[j]), yMap(v)) : ctx.moveTo(xMap(T[j]), yMap(v))));
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '13px Plex, Arial, sans-serif';
  ctx.fillText(
    W < 500 ? 'Illustrative · 50% line' : 'Illustrative, unverified · fraction lost with 50% line',
    m.l,
    m.t - 8,
  );
  let cbx = W - m.r + 10,
    cby = m.t,
    cbw = 16,
    cbh = ph;
  for (let i = 0; i < cbh; i++) {
    let val = vmax - ((vmax - vmin) * i) / cbh,
      rgb = cmap(val, vmin, vmax, o.cmap);
    ctx.fillStyle = `rgb(${rgb})`;
    ctx.fillRect(cbx, cby + i, cbw, 1);
  }
  ctx.strokeStyle = color('--ink');
  ctx.strokeRect(cbx, cby, cbw, cbh);
  ctx.fillStyle = color('--ink');
  ctx.textAlign = 'left';
  for (let val = vmin; val <= vmax + 1e-9; val += 10) {
    ctx.fillText(`${val}%`, cbx + 22, cby + cbh - ((val - vmin) / (vmax - vmin)) * cbh + 4);
  }
}
function drawCurves(r) {
  let { ctx, W, H } = sizeCanvas('curves'),
    m = margins.curves,
    pw = W - m.l - m.r,
    ph = H - m.t - m.b,
    { T, levels, lossTimes } = r,
    allLevels = byId('allCurves').checked,
    ymax = allLevels ? r.tau.at(-1) : 1.1 * Math.max(...r.csht, ...(baseline?.csht || []));
  ctx.fillStyle = color('--panel');
  ctx.fillRect(0, 0, W, H);
  let xMap = (x) => m.l + ((x - T[0]) / (T.at(-1) - T[0])) * pw,
    yMap = (y) => m.t + ph - (y / ymax) * ph;
  markerY.curves = yMap;
  ctx.strokeStyle = color('--line');
  ctx.strokeRect(m.l, m.t, pw, ph);
  ctx.font = '12px Plex, Arial, sans-serif';
  ctx.fillStyle = color('--ink');
  ctx.textAlign = 'center';
  ctx.fillText('Infusion duration T (min)', m.l + pw / 2, H - 11);
  ctx.save();
  ctx.translate(17, m.t + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('Time to decrement (min)', 0, 0);
  ctx.restore();
  drawDurationTicks(ctx, T, W, H - 27, xMap);
  ctx.textAlign = 'right';
  for (const y of ticks(0, ymax, 5)) {
    ctx.fillText(String(+y.toPrecision(3)), m.l - 7, yMap(y) + 4);
    ctx.beginPath();
    ctx.moveTo(m.l, yMap(y));
    ctx.lineTo(W - m.r, yMap(y));
    ctx.stroke();
  }
  for (const k of levels
    .map((_, i) => i)
    .sort((a, b) => Number(levels[a] === 0.5) - Number(levels[b] === 0.5))) {
    const half = levels[k] === 0.5;
    if (!half && !allLevels) continue;
    ctx.strokeStyle = color(half ? '--teal' : levels[k] < 0.5 ? '--blue' : '--amber');
    ctx.globalAlpha = half ? 1 : 0.56;
    ctx.lineWidth = half ? 3 : 1.2;
    ctx.beginPath();
    lossTimes[k].forEach((v, j) =>
      j ? ctx.lineTo(xMap(T[j]), yMap(v)) : ctx.moveTo(xMap(T[j]), yMap(v)),
    );
    ctx.stroke();
  }
  ctx.textAlign = 'left';
  ctx.font = '13px Plex, Arial, sans-serif';
  ctx.globalAlpha = 1;
  ctx.fillText('Teal · 50% loss', m.l, m.t - 8);
  if (allLevels && W > 490)
    ctx.fillText('Blue · below 50%     Amber · above 50%', m.l + 135, m.t - 8);
  if (baseline) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(m.l, m.t, pw, ph);
    ctx.clip();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = color('--ink');
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    baseline.csht.forEach((v, j) =>
      j ? ctx.lineTo(xMap(baseline.T[j]), yMap(v)) : ctx.moveTo(xMap(baseline.T[j]), yMap(v)),
    );
    ctx.stroke();
    ctx.restore();
  }
}
function renderTable(r) {
  let s =
    '<table><thead><tr><th>T</th>' +
    r.levels.map((f) => `<th>${Math.round(f * 100)}%</th>`).join('') +
    '</tr></thead><tbody>';
  for (let j = 0; j < r.T.length; j++) {
    s += `<tr><td>${r.T[j].toFixed(3)}</td>`;
    for (let k = 0; k < r.levels.length; k++) s += `<td>${r.lossTimes[k][j].toFixed(3)}</td>`;
    s += '</tr>';
  }
  document.getElementById('tableWrap').innerHTML = s + '</tbody></table>';
}
function csvSource(r) {
  return `,illustrative_unverified,${r.o.source},${[r.p.k10, r.p.k12, r.p.k21, r.p.k13, r.p.k31, r.p.rate].join(',')}\n`;
}
const csvHeader =
  ',review,source,k10_per_min,k12_per_min,k21_per_min,k13_per_min,k31_per_min,rate_per_min\n';
function timesCSV(r) {
  let s =
    'T_min,' +
    r.levels
      .map((f) => `time_to_${String(Math.round(f * 100)).padStart(2, '0')}pct_loss_min`)
      .join(',') +
    csvHeader;
  for (let j = 0; j < r.T.length; j++)
    s += [r.T[j], ...r.levels.map((_, k) => r.lossTimes[k][j])].join(',') + csvSource(r);
  return s;
}
function surfaceCSV(r) {
  let s =
    'time_after_stop_min,' +
    r.T.map((x) => `T_${Number(x.toPrecision(10))}_min`).join(',') +
    csvHeader;
  for (let i = 0; i < r.tau.length; i++) s += [r.tau[i], ...r.Z[i]].join(',') + csvSource(r);
  return s;
}
function dl(name, text) {
  let a = document.createElement('a'),
    blob = new Blob([text], { type: 'text/csv' });
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
document.getElementById('drugPreset').onchange = (e) => applyDrugPreset(e.target.value);
for (const el of document.querySelectorAll('.controls input, .controls select')) {
  for (const type of ['input', 'change'])
    el.addEventListener(
      type,
      () => {
        invalidate();
        if (['k10', 'k12', 'k21', 'k13', 'k31'].includes(el.id)) {
          document.getElementById('drugPreset').value = '';
          document.getElementById('presetDetails').textContent = 'Custom constants';
        }
      },
      true,
    );
}
populateDrugDropdown();
startExample();
document.getElementById('runBtn').onclick = compute;
document.getElementById('downloadTimes').onclick = () =>
  lastResult && dl('csht_fraction_loss_times.csv', timesCSV(lastResult));
document.getElementById('downloadSurface').onclick = () =>
  lastResult && dl('csht_fraction_lost_surface.csv', surfaceCSV(lastResult));
document.getElementById('downloadHeatmap').onclick = () => {
  let a = document.createElement('a');
  a.download = 'csht_fraction_lost_heatmap.png';
  a.href = document.getElementById('heatmap').toDataURL('image/png');
  a.click();
};
document.getElementById('showTable').onclick = () => {
  const box = document.getElementById('tableBox');
  box.classList.add('show');
  box.focus();
  box.scrollIntoView({ block: 'nearest' });
};
document.getElementById('closeTable').onclick = () => {
  document.getElementById('tableBox').classList.remove('show');
  document.getElementById('showTable').focus();
};
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.getElementById('tableBox').classList.contains('show'))
    document.getElementById('closeTable').click();
});
let resizePending = false;
new ResizeObserver(() => {
  if (!lastResult || resizePending) return;
  resizePending = true;
  requestAnimationFrame(() => {
    resizePending = false;
    if (!lastResult) return;
    drawHeatmap(lastResult);
    drawCurves(lastResult);
    updateInspector();
  });
}).observe(document.querySelector('.plots'));
