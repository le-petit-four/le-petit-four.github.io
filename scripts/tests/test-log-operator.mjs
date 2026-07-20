import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
const tests = [
  '\\operatorname{Log}_{10}(x)',
  '\\operatorname{log}_{10}(x)',
  '\\operatorname{Log}_{10}x',
];
for (const t of tests) {
  console.log(t, JSON.stringify(ce.parse(t).json));
}
