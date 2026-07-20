import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log(JSON.stringify(ce.parse("\\mathrm{l}\\mathrm{o}\\mathrm{g}_2(x)").json));
console.log(JSON.stringify(ce.parse("\\mathrm{l}\\mathrm{o}\\mathrm{g}(x)").json));
