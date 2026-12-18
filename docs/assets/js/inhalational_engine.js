/* Copyright (c) 2026 Julian W. Landaw | SPDX-License-Identifier: MIT */
const Inhalational = (() => {
  'use strict';
  const AGENTS = {
    sevoflurane: {
      label: 'Sevoflurane',
      bloodGas: 0.65,
      mac: 2.1,
      vaporizer: 2,
      note: 'Low blood solubility produces relatively rapid wash-in. Reference MAC is an adult educational value.',
    },
    desflurane: {
      label: 'Desflurane',
      bloodGas: 0.42,
      mac: 6.0,
      vaporizer: 6,
      note: 'Very low blood solubility produces rapid wash-in and washout in this model.',
    },
    isoflurane: {
      label: 'Isoflurane',
      bloodGas: 1.4,
      mac: 1.15,
      vaporizer: 1.2,
      note: 'Higher blood solubility slows alveolar wash-in relative to sevoflurane and desflurane.',
    },
    nitrousOxide: {
      label: 'Nitrous oxide',
      bloodGas: 0.47,
      mac: 104,
      vaporizer: 50,
      note: 'This simplified model does not include concentration or second-gas effects, diffusion hypoxia, or oxygen safety limits.',
    },
  };

  // Concentrations are fractions. The last two coordinates hold the imposed
  // vaporizer setting and the integral of net fresh gas entering the system.
  function transition(p, lambda, dt) {
    const a = p.fgf / p.circuit,
      b = p.va / p.circuit,
      c = p.va / p.frc,
      d = (p.co * lambda) / p.frc;
    const r = (0.75 * p.co) / 10.2,
      m = (0.2 * p.co) / 105,
      f = (0.05 * p.co) / 450;
    const matrix = [
      [-a - b, b, 0, 0, 0, a, 0],
      [c, -c - d, 0.75 * d, 0.2 * d, 0.05 * d, 0, 0],
      [0, r, -r, 0, 0, 0, 0],
      [0, m, 0, -m, 0, 0, 0],
      [0, f, 0, 0, -f, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [-p.fgf, 0, 0, 0, 0, p.fgf, 0],
    ];
    return math.expm(math.matrix(matrix.map((row) => row.map((v) => v * dt)))).toArray();
  }

  function simulate(p, samplesPerMinute = 20) {
    const drug = AGENTS[p.agent];
    if (
      !Object.hasOwn(AGENTS, p.agent) ||
      !Number.isInteger(samplesPerMinute) ||
      samplesPerMinute < 1 ||
      samplesPerMinute > 200
    )
      throw Error('Choose an agent and a valid sampling frequency.');
    for (const [field, min, max] of [
      ['duration', 1, 360],
      ['offTime', 0, 360],
      ['fgf', 0.1, 100],
      ['va', 0.1, 100],
      ['co', 0.5, 100],
      ['circuit', 0.1, 100],
      ['frc', 0.2, 100],
      ['vaporizer', 0, 1],
    ]) {
      if (!Number.isFinite(p[field]) || p[field] < min || p[field] > max)
        throw Error(`Enter ${field} between ${min} and ${max}.`);
    }
    const times = new Set([p.duration]);
    if (p.offTime < p.duration) times.add(p.offTime);
    for (let i = 0; i / samplesPerMinute < p.duration; i++) times.add(i / samplesPerMinute);
    const out = {
      t: [...times].sort((a, b) => a - b),
      fi: [],
      fa: [],
      vrg: [],
      muscle: [],
      fat: [],
      uptake: [],
      vapor: [],
      net: [],
    };
    const step = 1 / samplesPerMinute;
    const regular = transition(p, drug.bloodGas, step);
    let y = [0, 0, 0, 0, 0, 0, 0],
      previous = 0;
    for (const t of out.t) {
      const dt = t - previous;
      if (dt > 0) {
        const A = Math.abs(dt - step) < 1e-12 ? regular : transition(p, drug.bloodGas, dt);
        y = A.map((row) => row.reduce((sum, v, i) => sum + v * y[i], 0));
      }
      previous = t;
      y[5] = t < p.offTime ? p.vaporizer : 0;
      const [fi, fa, vrg, muscle, fat, vapor, net] = y;
      if (
        !y.every(Number.isFinite) ||
        y.slice(0, 5).some((v) => v < -1e-9 || v > p.vaporizer + 1e-9)
      )
        throw Error('Numerical solution outside model bounds.');
      for (const [key, value] of Object.entries({ fi, fa, vrg, muscle, fat, vapor, net }))
        out[key].push(value);
      out.uptake.push(p.co * drug.bloodGas * (fa - 0.75 * vrg - 0.2 * muscle - 0.05 * fat));
    }
    return out;
  }
  return { AGENTS, simulate };
})();
