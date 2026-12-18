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
  function plot(p, data) {
    const drug = AGENTS[p.agent],
      base = {
        paper_bgcolor: '#fff',
        plot_bgcolor: '#fff',
        margin: { l: 60, r: 22, t: 16, b: 48 },
        font: { family: 'system-ui, sans-serif', color: '#172033' },
        xaxis: { title: { text: 'Time (min)' }, gridcolor: '#e8eef6' },
        yaxis: { gridcolor: '#e8eef6' },
        legend: { orientation: 'h', y: -0.23 },
      },
      config = { responsive: false, displaylogo: false };
    Plotly.react(
      'fractionPlot',
      [
        trace(data.t, data.vapor, 'Vaporizer setting', '#94a3b8', 'dash'),
        trace(data.t, data.fi, 'Inspired / circuit', '#2563eb'),
        trace(data.t, data.fa, 'Alveolar / end-tidal', '#0f766e'),
        trace(data.t, data.vrg, 'Vessel-rich equivalent', '#d97706'),
      ],
      { ...base, yaxis: { ...base.yaxis, title: { text: 'Fraction (vol%)' } } },
      config,
    );
    Plotly.react(
      'tissuePlot',
      [
        trace(data.t, data.vrg, 'Vessel-rich', '#d97706'),
        trace(data.t, data.muscle, 'Muscle', '#7c3aed'),
        trace(data.t, data.fat, 'Fat', '#db2777'),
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
      ],
      {
        ...base,
        showlegend: false,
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
      plot(p, data);
      const slider = $('sample');
      slider.max = data.t.length - 1;
      slider.value = slider.max;
      slider.oninput = () => {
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
      };
      slider.oninput();
    } catch (error) {
      $('inputError').textContent = error.message;
      document.querySelector('.workspace').hidden = true;
    }
  }
  function selectAgent() {
    const drug = AGENTS[$('agent').value];
    $('vaporizer').value = drug.vaporizer;
    render();
  }
  function reset() {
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
  // The container can resize independently of the top-level window.
  const resize = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      if (
        target.data &&
        contentRect.width > 0 &&
        Math.abs(target._fullLayout.width - contentRect.width) > 1
      )
        Plotly.relayout(target, { width: Math.floor(contentRect.width) });
    }
  });
  document.querySelectorAll('.plot').forEach((el) => resize.observe(el));
  render();
})();
