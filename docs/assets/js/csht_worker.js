/* Copyright (c) 2026 Julian W. Landaw | SPDX-License-Identifier: MIT */
importScripts('csht_engine.js');
self.onmessage = async ({ data }) => {
  try {
    self.postMessage({
      result: await Csht.calculate(data, (progress) => self.postMessage({ progress })),
    });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
