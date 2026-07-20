import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();

const tests = [
  '\\mathrm{Log}_{10}(x)',
  '\\mathrm{Log}_{10}x',
  'Log_{10}(x)',
  'Log_{10}x',
  '\\log_{10}(x)',
  '\\log_{10}x',
  '\\mathrm{log}_{10}(x)',
  '\\mathrm{log}_{10}x'
];

for (const t of tests) {
  console.log(t, JSON.stringify(ce.parse(t).json));
}
