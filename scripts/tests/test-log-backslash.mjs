import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log(JSON.stringify(ce.parse('\\Log_{10}(x)').json));
