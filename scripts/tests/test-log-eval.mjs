import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
const parsed = ce.parse('\\mathrm{Log}_{10}(x)');
console.log("JSON:", parsed.json);
try {
  console.log("Eval:", parsed.evaluate({ x: 100 }).json);
} catch (e) {
  console.log("Error:", e);
}
