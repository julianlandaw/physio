/* Copyright (c) 2026 Julian W. Landaw | SPDX-License-Identifier: MIT */
(() => {
  const durations = [15, 60, 240];
  const propofol = PHYSIO_DRUG_REGISTRY.drugs.find((drug) => drug.id === 'propofol');
  const params = { ...propofol.microconstants, rate: 1 };
  const curves = durations.map((minutes) => {
    const points = [[0, 100]];
    for (let loss = 2; loss < 100; loss += 2) {
      points.push([Csht.cst(minutes, params, loss / 100), 100 - loss]);
    }
    return { half: points.find(([, remaining]) => remaining === 50)[0], points };
  });
  let active = 1;
  const chart = document.getElementById('curve');
  const calculator = document.getElementById('openCsht');
  const path = calculator.getAttribute('href');
  const buttons = [...document.querySelectorAll('.figure button')];
  function draw() {
    const data = curves[active],
      w = Math.round(chart.getBoundingClientRect().width),
      h = w < 410 ? 186 : 192;
    if (w < 1) return;
    const right = w - 7,
      bottom = h - 44,
      left = 42,
      top = 32,
      mid = (top + bottom) / 2;
    const max = 5 * Math.ceil((Math.max(...curves.map((c) => c.half)) * 2) / 5);
    const x = (t) => left + ((right - left) * t) / max,
      y = (p) => bottom - ((bottom - top) * p) / 100;
    const line = data.points
      .map(([t, p], i) => (i ? 'L' : 'M') + x(t).toFixed(2) + ' ' + y(p).toFixed(2))
      .join(' ');
    const px = x(data.half);
    const half = data.half.toFixed(1);
    const ticks = [0, 50, 100].map(
      (value) => `
     <path d="M${left} ${y(value)} H${right}" stroke="${value === 50 ? '#7da7a7' : '#ffffff26'}" ${value === 50 ? 'stroke-dasharray="4 4"' : ''}/>
     <text fill="#c2d7d9" text-anchor="end" x="${left - 8}" y="${y(value) + 4}">${value}%</text>`,
    );
    for (let i = 0; i <= 5; i++) {
      const t = (i * max) / 5;
      ticks.push(`<path d="M${x(t)} ${top} V${bottom}" stroke="#ffffff14"/>
       <text text-anchor="middle" x="${x(t)}" y="${bottom + 16}" fill="#c2d7d9">${t}</text>`);
    }
    chart.setAttribute('viewBox', `0 0 ${w} ${h}`);
    chart.setAttribute('height', h);
    chart.innerHTML = `
     <defs>
      <clipPath id="bounds"><rect x="${left}" y="${top}" width="${right - left}" height="${bottom - top}"/></clipPath>
      <linearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
       <stop stop-color="#65efd7" stop-opacity=".29"/>
       <stop offset="1" stop-color="#65efd7" stop-opacity=".01"/>
      </linearGradient>
     </defs>
     <text x="0" y="13" fill="#cfe1e4">Plasma concentration at stop = 100%</text>
     ${ticks.join('')}
     <text x="${(left + right) / 2}" y="${h - 6}" text-anchor="middle" fill="#c2d7d9">Minutes after stopping</text>
     <g clip-path="url(#bounds)">
      <path d="${line} L${x(data.points.at(-1)[0])} ${bottom} H${left} Z" fill="url(#fill)"/>
      <path d="${line}" fill="none" stroke="#89f2d9" stroke-width="3"/>
     </g>
     <path d="M${px} ${mid}V${bottom}" stroke="#89f2d9" stroke-dasharray="3 3"/>
     <circle cx="${px}" cy="${mid}" r="5" stroke="#154048" stroke-width="2" fill="#9ff7db"/>
     <text x="${px + 10}" y="${mid - 10}" fill="#adffe9" font-size="14" font-weight="600">${half} min</text>`;
    calculator.setAttribute('href', `${path}?drug=propofol&minutes=${durations[active]}`);
    document.querySelector('#result strong').textContent = half + ' min';
  }
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        active = i;
        buttons.forEach((el, j) => el.setAttribute('aria-pressed', i === j));
        draw();
      }),
  );
  window.addEventListener('resize', draw);
  draw();
})();
