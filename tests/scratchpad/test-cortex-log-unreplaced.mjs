import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log("\\mathrm{log} x:", JSON.stringify(ce.parse('\\mathrm{log} x').json));
console.log("\\mathrm{log}_{10} x:", JSON.stringify(ce.parse('\\mathrm{log}_{10} x').json));
console.log("\\mathrm{Log}_{10}(x):", JSON.stringify(ce.parse('\\mathrm{Log}_{10}(x)').json));
