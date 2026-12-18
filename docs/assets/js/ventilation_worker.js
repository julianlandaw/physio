/* Copyright (c) 2026 Julian W. Landaw | SPDX-License-Identifier: MIT */
importScripts(
  'ventilation_co2.js',
  'ventilation_regions.js',
  'ventilation_scenarios.js',
  'ventilation_engine.js',
);
self.onmessage = ({ data: { id, settings, co2State } }) => {
  try {
    const run = Ventilation.simulate(settings, { co2State });
    self.postMessage({ id, run });
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
