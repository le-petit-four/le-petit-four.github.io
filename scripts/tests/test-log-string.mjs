import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log(ce.parse('Log_{10}(x)').json);
console.log(ce.parse('\\mathrm{Log}_{10}(x)').json);
