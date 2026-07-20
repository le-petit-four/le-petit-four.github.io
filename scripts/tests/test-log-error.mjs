import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
const tests = [
  '\\invalidcommand',
  '\\foo',
  '\\Log_{10}(x)',
  '\\log(x)'
];
for (const t of tests) {
  const parsed = ce.parse(t);
  if (parsed.json && parsed.json[0] === 'Error') {
    console.log(t, '->', JSON.stringify(parsed.json));
  } else if (Array.isArray(parsed.json)) {
    console.log(t, '->', JSON.stringify(parsed.json));
  }
}
