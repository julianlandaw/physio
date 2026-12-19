/* Copyright (c) 2026 Julian W. Landaw | SPDX-License-Identifier: MIT */
(() => {
  const controls = document.querySelector('.sim-controls');
  const results = document.querySelector('.sim-results');
  const chart = document.querySelector('.sim-chart');
  const key = results.querySelector('.sim-key');

  // Measure the normal-flow results column, never the sticky panel. Document
  // coordinates keep the graph size independent of either scroll position.
  function fitWorkspace() {
    const panel = controls.getBoundingClientRect();
    const column = results.getBoundingClientRect();
    const split =
      !results.hidden &&
      column.width > 0 &&
      (panel.right <= column.left || column.right <= panel.left);
    document.body.classList.toggle('split-view', split);
    if (!split) return;

    const panelTop = results.getBoundingClientRect().top + window.scrollY;
    const chartTop = chart.getBoundingClientRect().top + window.scrollY;
    const keyHeight = key?.offsetHeight || 0;
    controls.style.setProperty('--panel-start', Math.ceil(panelTop) + 'px');
    chart.style.setProperty('--chart-start', Math.ceil(chartTop + keyHeight) + 'px');
  }

  // Account for wrapped labels, late-loading fonts, and expanding the guide.
  let frame;
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(fitWorkspace);
  });
  observer.observe(document.body);
  observer.observe(results);
  if (key) observer.observe(key);
  window.addEventListener('resize', fitWorkspace);
  fitWorkspace();
})();
