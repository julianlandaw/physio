/* Copyright (c) 2026 Julian W. Landaw | SPDX-License-Identifier: MIT */
(() => {
  'use strict';
  const { AGENTS, simulate } = Inhalational;
  const $ = (id) => document.getElementById(id);
  const numeric = (id) => $(id).valueAsNumber;
  const params = () => ({
    agent: $('agent').value,
    vaporizer: numeric('vaporizer') / 100,
    fgf: numeric('fgf'),
    offTime: numeric('offTime'),
    va: numeric('va'),
    frc: numeric('frc'),
    circuit: numeric('circuitVolume'),
    co: numeric('co'),
    duration: numeric('duration'),
  });
  const round = (n) => (Number.isFinite(n) ? n.toFixed(n >= 10 ? 1 : 2) : '—');

  const trace = (x, y, name, color, dash) => ({
    x,
    y: y.map((value) => value * 100),
    name,
    line: { color, width: 2, shape: dash ? 'hv' : 'linear', dash: dash || 'solid' },
    hovertemplate: '%{y:.2f}% at %{x:.1f} min<extra>' + name + '</extra>',
  });
  const plotIds = ['fractionPlot', 'tissuePlot', 'uptakePlot'];
  let current, saved;
  const color = (token) =>
    getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  function overlay(key, name, scale = 100) {
    if (!saved) return [];
    return [
      {
        x: saved.data.t,
        y: saved.data[key].map((n) => n * scale),
        name: 'Saved ' + name,
        line: { color: color('--text'), dash: 'dash', width: 2 },
      },
    ];
  }
  function markers(p, time) {
    const vertical = (x, color, dash) => ({
      type: 'line',
      xref: 'x',
      yref: 'paper',
      x0: x,
      x1: x,
      y0: 0,
      y1: 1,
      line: { color, dash, width: 1.6 },
    });
    const shapes = [vertical(time, color('--ink'), 'solid')];
    if (p.offTime <= p.duration) shapes.push(vertical(p.offTime, color('--amber'), 'dot'));
    return shapes;
  }
  function plot(p, data) {
    const drug = AGENTS[p.agent],
      base = {
        paper_bgcolor: color('--panel'),
        shapes: markers(p, data.t[$('sample').valueAsNumber]),
        annotations:
          p.offTime <= p.duration
            ? [
                {
                  x: p.offTime,
                  y: 1,
                  xref: 'x',
                  yref: 'paper',
                  text: 'Off',
                  showarrow: false,
                  yanchor: 'bottom',
                  font: { color: color('--amber') },
                },
              ]
            : [],
        plot_bgcolor: color('--panel'),
        margin: { l: 60, r: 22, t: 51, b: 48 },
        font: { family: 'Plex, Arial, sans-serif', color: color('--ink') },
        xaxis: { title: { text: 'Time (min)' }, gridcolor: color('--line') },
        yaxis: { gridcolor: color('--line') },
        legend: { orientation: 'h', y: -0.23 },
      },
      config = { responsive: false, displaylogo: false, displayModeBar: 'hover' };
    Plotly.react(
      'fractionPlot',
      [
        trace(data.t, data.vapor, 'Vaporizer setting', '#8797a9', 'dot'),
        trace(data.t, data.fi, 'Inspired / circuit', color('--blue')),
        trace(data.t, data.fa, 'Alveolar / end-tidal', color('--teal')),
        trace(data.t, data.vrg, 'Vessel-rich equivalent', color('--amber')),
        ...overlay('fa', 'alveolar'),
      ],
      { ...base, yaxis: { ...base.yaxis, title: { text: 'Fraction (vol%)' } } },
      config,
    );
    Plotly.react(
      'tissuePlot',
      [
        trace(data.t, data.vrg, 'Vessel-rich', color('--amber')),
        trace(data.t, data.muscle, 'Muscle', color('--purple')),
        trace(data.t, data.fat, 'Fat', color('--pink')),
        ...overlay('vrg', 'vessel-rich'),
      ],
      { ...base, yaxis: { ...base.yaxis, title: { text: 'Partial-pressure equivalent (vol%)' } } },
      config,
    );
    Plotly.react(
      'uptakePlot',
      [
        {
          x: data.t,
          y: data.uptake,
          name: 'Pulmonary uptake',
          line: { color: '#0891b2', width: 2 },
          fill: 'tozeroy',
          fillcolor: 'rgba(8,145,178,.15)',
          hovertemplate: '%{y:.3f} L-equivalent/min<extra>Uptake</extra>',
        },
        ...overlay('uptake', 'exchange', 1),
      ],
      {
        ...base,
        showlegend: !!saved,
        yaxis: { ...base.yaxis, title: { text: 'Exchange (L-equiv/min)' } },
      },
      config,
    );
    const last = data.t.length - 1,
      fi = data.fi[last],
      fa = data.fa[last];
    $('metricFi').textContent = `${round(fi * 100)}%`;
    $('metricFa').textContent = `${round(fa * 100)}%`;
    $('metricVrg').textContent = `${round(data.vrg[last] * 100)}%`;
    $('metricMac').textContent = round((fa * 100) / drug.mac);
    $('metricRatio').textContent = fi > 0.00001 ? round(fa / fi) : '—';
  }
  function render() {
    const p = params(),
      drug = AGENTS[p.agent];
    $('bloodGas').textContent = round(drug.bloodGas);
    $('mac').textContent = `${drug.mac}%`;
    $('agentNote').textContent = drug.note;

    try {
      const field = document.querySelector('input:invalid');
      if (field)
        throw Error(
          field.labels[0].firstChild.textContent.trim() + ' — ' + field.validationMessage,
        );
      const data = simulate(p);
      $('inputError').textContent = '';
      document.querySelector('.workspace').hidden = false;
      current = { p, data };
      $('saveCurves').disabled = false;
      $('jumpOff').disabled = p.offTime > p.duration;
      const slider = $('sample');
      slider.max = data.t.length - 1;
      slider.value = slider.max;
      function updateSample() {
        const i = slider.valueAsNumber;
        const time = `${data.t[i]} min`;
        slider.setAttribute('aria-valuetext', time);
        $('sampleValues').textContent = [
          time,
          ...['fi', 'fa', 'vrg', 'muscle', 'fat'].map(
            (key, j) =>
              `${['Inspired', 'Alveolar', 'Vessel-rich', 'Muscle', 'Fat'][j]} ${round(data[key][i] * 100)}%`,
          ),
          `Exchange ${data.uptake[i].toFixed(4)} L-equivalent/min`,
        ].join(' · ');
      }
      slider.oninput = () => {
        updateSample();
        for (const id of plotIds)
          Plotly.relayout(id, { shapes: markers(p, data.t[slider.valueAsNumber]) });
      };
      plot(p, data);
      updateSample();
    } catch (error) {
      current = null;
      $('saveCurves').disabled = true;
      $('inputError').textContent = error.message;
      document.querySelector('.workspace').hidden = true;
    }
  }
  function selectAgent() {
    const drug = AGENTS[$('agent').value];
    $('vaporizer').value = drug.vaporizer;
    render();
  }
  function redraw() {
    if (current) plot(current.p, current.data);
  }
  document.addEventListener('physio:theme', redraw);
  function clearSaved() {
    saved = null;
    $('clearCurves').hidden = true;
    $('savedDescription').textContent = '';
  }
  $('clearCurves').onclick = () => {
    clearSaved();
    redraw();
  };
  $('saveCurves').onclick = () => {
    if (!current) return;
    saved = current;
    const { p } = saved;
    $('clearCurves').hidden = false;
    $('savedDescription').textContent =
      `Dashed curves · ${AGENTS[p.agent].label}, ${p.fgf} L/min, ${round(p.vaporizer * 100)}%, shutoff at ${p.offTime} min.`;
    redraw();
  };
  function inspect(time) {
    if (!current) return;
    const times = current.data.t;
    $('sample').value = times.reduce(
      (nearest, t, i) => (Math.abs(t - time) < Math.abs(times[nearest] - time) ? i : nearest),
      0,
    );
    $('sample').oninput();
  }
  $('jumpOff').onclick = () => {
    if (current) inspect(current.p.offTime);
  };
  function reset() {
    clearSaved();
    $('agent').value = 'sevoflurane';
    $('vaporizer').value = 2;
    $('fgf').value = 4;
    $('offTime').value = 60;
    $('va').value = 4;
    $('frc').value = 2.5;
    $('circuitVolume').value = 2;
    $('co').value = 5;
    $('duration').value = 120;
    render();
  }
  Object.entries(AGENTS).forEach(([id, drug]) => $('agent').append(new Option(drug.label, id)));
  $('agent').value = 'sevoflurane';
  $('agent').addEventListener('change', selectAgent);
  ['vaporizer', 'fgf', 'offTime', 'va', 'frc', 'circuitVolume', 'co', 'duration'].forEach((id) => {
    $(id).addEventListener('change', render);
    $(id).addEventListener('input', () => {
      if (!$(id).validity.valid) render();
    });
  });
  $('resetBtn').addEventListener('click', reset);
  // Reflect viewport resizes immediately. The observer also covers grid,
  // inspector and toolbar changes that leave the viewport unchanged.
  const plots = plotIds.map($);
  function fitPlots() {
    for (const plot of plots) {
      const width = plot.clientWidth,
        height = plot.clientHeight;
      if (
        plot.data &&
        width &&
        height &&
        (Math.abs(plot._fullLayout.width - width) > 1 ||
          Math.abs(plot._fullLayout.height - height) > 1)
      )
        Plotly.relayout(plot, { width, height });
    }
  }
  const resize = new ResizeObserver(fitPlots);
  plots.forEach((plot) => resize.observe(plot));
  window.addEventListener('resize', fitPlots);
  render();
  for (const id of plotIds) $(id).on('plotly_click', (event) => inspect(event.points[0].x));
})();
