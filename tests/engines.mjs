// Each worker gets a fresh global scope, matching the classic browser scripts.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
if (isMainThread) {
  for (const file of fs.readdirSync('tests').filter((name) => name.endsWith('.worker.js'))) {
    const worker = new Worker(new URL(import.meta.url), { workerData: file });
    const result = await new Promise((resolve, reject) => {
      worker.once('message', resolve);
      worker.once('error', reject);
      worker.once('exit', () => reject(Error(file + ' did not report completion')));
    });
    if (!result.passed) throw Error(file + ': ' + result.error);
    console.log(`PASS ${file} (${result.checks.length})`);
  }
} else {
  function load(file) {
    const filename = path.join('tests', file);
    vm.runInThisContext(fs.readFileSync(filename, 'utf8'), { filename, displayErrors: false });
  }
  globalThis.self = globalThis;
  globalThis.postMessage = (result) => parentPort.postMessage(result);
  globalThis.importScripts = (...files) => files.forEach(load);
  load(workerData);
}
