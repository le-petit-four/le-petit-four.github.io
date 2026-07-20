import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log(ce.parse('L o g_{10}(x)').json);
console.log(ce.parse('L o g_{10}x').json);
