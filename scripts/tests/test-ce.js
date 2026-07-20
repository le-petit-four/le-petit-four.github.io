import { ComputeEngine } from '@cortex-js/compute-engine';

const ce = new ComputeEngine();
const expr = ce.parse('x^2 + \\sin(x)');

const start = performance.now();
let sum = 0;
// We can bind 'x' in the engine?
for (let i = 0; i < 1000; i++) {
  ce.assign('x', i);
  sum += expr.evaluate().value;
}
const end = performance.now();
console.log(`Evaluated 1000 times in ${end - start}ms, sum=${sum}`);

