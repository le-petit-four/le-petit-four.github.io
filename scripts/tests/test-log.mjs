import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log(ce.parse('\\mathrm{Log}_{10}(x)').json);
console.log(ce.parse('\\log_{10}(x)').json);
console.log(ce.parse('\\log_{10}x').json);
console.log(ce.parse('\\mathrm{log}_{10}(x)').json);
console.log(ce.parse('\\mathrm{Log}_{10}x').json);
