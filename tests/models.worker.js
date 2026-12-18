/* Copyright (c) 2026 Julian W. Landaw | SPDX-License-Identifier: MIT */
importScripts(
  ...[
    'math',
    'drug_registry',
    'threecompartmentmodel_units',
    'threecompartmentmodel_engine',
    'csht_engine',
    'inhalational_engine',
  ].map((name) => '../docs/assets/js/' + name + '.js'),
);
const checks = [];
function check(name, value) {
  if (!value) throw Error(name);
  checks.push(name);
}
const near = (a, b, tol = 1e-8) => Math.abs(a - b) < tol;
(async () => {
  for (const drug of PHYSIO_DRUG_REGISTRY.drugs) {
    const pk = resolvePkParameters(drug.pk);
    const p = { ...drug.microconstants, rate: 1 };
    check(
      drug.id + ' microconstants',
      Object.entries(drug.microconstants).every(([key, value]) => near(pk[key], value, 1e-13)),
    );
    for (const time of [1, 60, 300]) {
      const sim = simulatePkModel({
        pk,
        ke0: 0,
        initialConcentration: 0,
        finalTime: time,
        dosingPlan: { rateEvents: [{ start: 0, end: time, rate: 1 }] },
      });
      const half = contextSensitiveHalfTime(sim, pk);
      check(drug.id + ' half time at ' + time, near(half, Csht.cst(time, p, 0.5), 1e-6));
    }
  }
  for (const yscale of ['linear', 'log']) {
    const drug = PHYSIO_DRUG_REGISTRY.drugs.find((d) => d.id === 'methadone');
    for (const [lossstep, maxloss] of [
      [5, 95],
      [50, 50],
      [9, 27],
    ]) {
      const { tau, csht, levels, lossTimes } = await Csht.calculate({
        p: { ...drug.microconstants, rate: 1 },
        o: { yscale, tmin: 1, tmax: 300, npoints: 10, taupoints: 10, lossstep, maxloss },
      });
      check(
        'whole decrement domain ' + yscale,
        levels.includes(0.5) &&
          csht.length === 10 &&
          tau[0] === 0 &&
          tau.every((v, i) => !i || v > tau[i - 1]) &&
          lossTimes.flat().every((t) => t > tau[yscale === 'log' ? 1 : 0] && t < tau.at(-1)),
      );
      if (yscale === 'log') check('log sampling', near(tau[3] / tau[2], tau[2] / tau[1]));
    }
  }
  const base = {
    agent: 'sevoflurane',
    fgf: 4,
    va: 4,
    co: 5,
    frc: 2.5,
    circuit: 2,
    offTime: 60,
    duration: 120,
    vaporizer: 0.02,
  };
  const reference = Inhalational.simulate(base);
  for (const [t, v] of [
    [5, 1.077918],
    [15, 1.389663],
    [60, 1.560931],
    [61, 1.005115],
    [65, 0.493684],
    [75, 0.202175],
    [120, 0.106318],
  ])
    check('alveolar % at ' + t, near(reference.fa[t * 20] * 100, v, 1e-6));
  const small = Inhalational.simulate({ ...base, circuit: 0.1, duration: 1 });
  check(
    'small circuit',
    near(small.fi.at(-1) * 100, 1.346829, 1e-6) && near(small.fa.at(-1) * 100, 0.697133, 1e-6),
  );
  for (const [agent, drug] of Object.entries(Inhalational.AGENTS)) {
    const p = {
      ...base,
      agent,
      vaporizer: drug.vaporizer / 100,
      offTime: 11.023,
      duration: 30.102,
    };
    const a = Inhalational.simulate(p),
      b = Inhalational.simulate(p, 40);
    check(
      agent + ' exact switch and end',
      a.t.includes(p.offTime) && a.t.at(-1) === p.duration && a.vapor[a.t.indexOf(p.offTime)] === 0,
    );
    check(agent + ' signed exchange', a.uptake.some((x) => x < 0) && a.uptake.some((x) => x > 0));
    check(
      agent + ' bounds and convergence',
      ['fi', 'fa', 'vrg', 'muscle', 'fat'].every((k) =>
        a[k].every((v, i) => v >= 0 && v <= p.vaporizer && near(v, b[k][b.t.indexOf(a.t[i])])),
      ),
    );
    check(
      agent + ' conservation',
      a.t.every((_, i) =>
        near(
          a.net[i],
          p.circuit * a.fi[i] +
            p.frc * a.fa[i] +
            drug.bloodGas * (10.2 * a.vrg[i] + 105 * a.muscle[i] + 450 * a.fat[i]),
        ),
      ),
    );
  }
  self.postMessage({ passed: true, checks });
})().catch((error) => self.postMessage({ passed: false, checks, error: error.stack }));
