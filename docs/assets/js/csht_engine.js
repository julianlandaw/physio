/* Copyright (c) 2026 Julian W. Landaw | SPDX-License-Identifier: MIT */
const Csht = (() => {
  'use strict';
  const N = 3;
  const z = () => [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ],
    eye = () => [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
  function madd(A, B) {
    let C = z();
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) C[i][j] = A[i][j] + B[i][j];
    return C;
  }
  function msub(A, B) {
    let C = z();
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) C[i][j] = A[i][j] - B[i][j];
    return C;
  }
  function mscale(A, s) {
    let C = z();
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) C[i][j] = s * A[i][j];
    return C;
  }
  function mmul(A, B) {
    let C = z();
    for (let i = 0; i < N; i++)
      for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) C[i][j] += A[i][k] * B[k][j];
    return C;
  }
  function mvec(A, x) {
    let y = [0, 0, 0];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) y[i] += A[i][j] * x[j];
    return y;
  }
  function norm1(A) {
    let best = 0;
    for (let j = 0; j < N; j++) {
      let s = 0;
      for (let i = 0; i < N; i++) s += Math.abs(A[i][j]);
      best = Math.max(best, s);
    }
    return best;
  }
  function solve3(Ain, bin) {
    let A = Ain.map((r) => r.slice()),
      b = bin.slice(),
      x = [0, 0, 0];
    for (let k = 0; k < N; k++) {
      let piv = k,
        best = Math.abs(A[k][k]);
      for (let i = k + 1; i < N; i++) {
        let v = Math.abs(A[i][k]);
        if (v > best) {
          best = v;
          piv = i;
        }
      }
      if (best < 1e-15) throw Error('Singular matrix');
      if (piv !== k) {
        [A[k], A[piv]] = [A[piv], A[k]];
        [b[k], b[piv]] = [b[piv], b[k]];
      }
      for (let i = k + 1; i < N; i++) {
        let m = A[i][k] / A[k][k];
        A[i][k] = 0;
        for (let j = k + 1; j < N; j++) A[i][j] -= m * A[k][j];
        b[i] -= m * b[k];
      }
    }
    for (let i = N - 1; i >= 0; i--) {
      let s = b[i];
      for (let j = i + 1; j < N; j++) s -= A[i][j] * x[j];
      x[i] = s / A[i][i];
    }
    return x;
  }
  function msolve(A, B) {
    let X = z();
    for (let c = 0; c < N; c++) {
      let x = solve3(A, [B[0][c], B[1][c], B[2][c]]);
      for (let i = 0; i < N; i++) X[i][c] = x[i];
    }
    return X;
  }
  function expm3(Ain) {
    if (!Number.isFinite(norm1(Ain))) throw Error('Rate or duration outside numerical range.');
    const b = [
        64764752532480000, 32382376266240000, 7771770303897600, 1187353796428800, 129060195264000,
        10559470521600, 670442572800, 33522128640, 1323241920, 40840800, 960960, 16380, 182, 1,
      ],
      theta = 5.371920351148152;
    let s = norm1(Ain) > theta ? Math.ceil(Math.log2(norm1(Ain) / theta)) : 0,
      A = mscale(Ain, 1 / Math.pow(2, s)),
      I = eye(),
      A2 = mmul(A, A),
      A4 = mmul(A2, A2),
      A6 = mmul(A4, A2),
      T1 = z(),
      T2,
      Uin = z(),
      U,
      V = z();
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) T1[i][j] = b[13] * A6[i][j] + b[11] * A4[i][j] + b[9] * A2[i][j];
    T2 = mmul(A6, T1);
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++)
        Uin[i][j] = T2[i][j] + b[7] * A6[i][j] + b[5] * A4[i][j] + b[3] * A2[i][j] + b[1] * I[i][j];
    U = mmul(A, Uin);
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) T1[i][j] = b[12] * A6[i][j] + b[10] * A4[i][j] + b[8] * A2[i][j];
    T2 = mmul(A6, T1);
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++)
        V[i][j] = T2[i][j] + b[6] * A6[i][j] + b[4] * A4[i][j] + b[2] * A2[i][j] + b[0] * I[i][j];
    let R = msolve(msub(V, U), madd(V, U));
    for (let k = 0; k < s; k++) R = mmul(R, R);
    return R;
  }
  function Aof(p) {
    return [
      [-(p.k10 + p.k12 + p.k13), p.k21, p.k31],
      [p.k12, -p.k21, 0],
      [p.k13, 0, -p.k31],
    ];
  }
  function xInfuse(T, p) {
    let A = Aof(p),
      E = expm3(mscale(A, T)),
      rhs = mvec(msub(E, eye()), [p.rate, 0, 0]);
    const state = solve3(A, rhs);
    if (!state.every(Number.isFinite) || state[0] <= 0)
      throw Error('Unresolvable infusion. Check times and rate constants.');
    return state;
  }
  function lossTau(tau, p, xT) {
    let x = mvec(expm3(mscale(Aof(p), tau)), xT);
    return 1 - x[0] / xT[0];
  }
  function cst(T, p, frac) {
    let xT = xInfuse(T, p),
      lo = 0,
      hi = 10000;
    while (lossTau(hi, p, xT) < frac) {
      hi *= 2;
      if (hi > 1e8) throw Error('Could not bracket root');
    }
    for (let it = 0; it < 85; it++) {
      let mid = (lo + hi) / 2;
      if (lossTau(mid, p, xT) >= frac) hi = mid;
      else lo = mid;
      if (Math.abs(hi - lo) < 1e-9 * Math.max(1, hi)) break;
    }
    return (lo + hi) / 2;
  }

  function validate(p, o) {
    if (
      ![p.k10, p.k12, p.k13, p.k21, p.k31, p.rate, o.tmin, o.tmax].every(Number.isFinite) ||
      p.k10 <= 0 ||
      p.k21 <= 0 ||
      p.k31 <= 0 ||
      p.rate <= 0 ||
      p.k12 < 0 ||
      p.k13 < 0
    )
      throw Error('Fill all fields. Rates must be positive except k12 and k13, which may be zero.');
    if (
      o.tmin <= 0 ||
      o.tmax <= o.tmin ||
      ![o.npoints, o.taupoints].every(Number.isInteger) ||
      o.npoints < 2 ||
      o.npoints > 500 ||
      o.taupoints < 2 ||
      o.taupoints > 1000 ||
      o.npoints * o.taupoints > 200000
    )
      throw Error(
        'Use increasing positive times, 2–500 T points and 2–1,000 tau points (200,000 cells maximum).',
      );
    if (
      ![o.lossstep, o.maxloss].every(Number.isInteger) ||
      o.lossstep < 1 ||
      o.lossstep > o.maxloss ||
      o.maxloss >= 100
    )
      throw Error('Use whole percentages from 1 to 99 with step no greater than maximum.');
  }
  const lin = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * (i / (n - 1)));
  async function calculate({ p, o }, progress = () => {}) {
    validate(p, o);
    const T = lin(o.tmin, o.tmax, o.npoints);
    const levels = Array.from(
      { length: Math.floor(o.maxloss / o.lossstep) },
      (_, i) => ((i + 1) * o.lossstep) / 100,
    );
    if (!levels.includes(0.5)) levels.push(0.5);
    levels.sort((a, b) => a - b);
    const lossTimes = levels.map(() => []);
    for (let j = 0; j < T.length; j++) {
      for (const [k, frac] of levels.entries()) {
        const time = cst(T[j], p, frac);
        if (!Number.isFinite(time) || time <= 0) throw Error('Cannot calculate loss time.');
        lossTimes[k].push(time);
      }
      if (j % 4 === 0) await progress(`Decrement times ${j + 1}/${T.length}`);
    }
    const csht = lossTimes[levels.indexOf(0.5)];
    const min = Math.min(...lossTimes[0]) * 0.5,
      max = Math.max(...lossTimes.at(-1)) * 1.02;
    const tau =
      o.yscale === 'log'
        ? [0, ...lin(Math.log(min), Math.log(max), o.taupoints).map(Math.exp)]
        : lin(0, max, o.taupoints);
    const xT = T.map((t) => xInfuse(t, p)),
      A = Aof(p),
      Z = [];
    for (const [i, t] of tau.entries()) {
      const E = expm3(mscale(A, t));
      const row = xT.map((x) => 100 * (1 - mvec(E, x)[0] / x[0]));
      if (!row.every(Number.isFinite)) throw Error('Numerical range exceeded.');
      Z.push(row);
      if (i % 8 === 0) await progress(`Heat map ${i + 1}/${tau.length}`);
    }
    return { p, o, T, tau, levels, lossTimes, csht, Z };
  }
  return { validate, calculate, cst };
})();
