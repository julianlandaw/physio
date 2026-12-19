/* Copyright (c) 2026 Julian W. Landaw | SPDX-License-Identifier: MIT */
(() => {
  const byId = (id) => document.getElementById(id);
  const spaces = document.querySelectorAll('[data-space]');
  for (const space of spaces)
    space.addEventListener('click', () => {
      for (const item of spaces) {
        item.setAttribute('aria-pressed', String(item === space));
        byId(item.dataset.space).hidden = item !== space;
      }
    });
  const demo = byId('breath');
  if (!demo) return;
  function drawBreath() {
    const resistance = byId('resistance').valueAsNumber;
    const compliance = byId('compliance').valueAsNumber;
    const peep = 5,
      flow = 0.5,
      volume = 500;
    const plateau = peep + volume / compliance;
    const resistive = resistance * flow;
    const y = (pressure) => 119 - pressure * 1.8;
    byId('rValue').textContent = resistance + ' cmH₂O·s/L';
    byId('cValue').textContent = compliance + ' mL/cmH₂O';
    byId('peak').textContent = (plateau + resistive).toFixed(1);
    byId('plateau').textContent = plateau.toFixed(1);
    byId('tau').textContent = ((resistance * compliance) / 1000).toFixed(2) + ' s';
    byId('tube').setAttribute('stroke-width', 15 - resistance * 0.3);
    byId('balloon').setAttribute('stroke-width', 6 - compliance * 0.05);
    byId('pressureTrace').setAttribute(
      'd',
      `M22 ${y(peep)}H35V${y(peep + resistive)}L155 ${y(plateau + resistive)}V${y(plateau)}H234`,
    );
  }
  demo.addEventListener('input', drawBreath);
  drawBreath();
})();
