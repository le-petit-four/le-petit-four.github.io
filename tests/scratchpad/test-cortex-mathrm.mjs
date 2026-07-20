import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log("\\mathrm{log}_2(x):", JSON.stringify(ce.parse("\\mathrm{log}_2(x)").json));
console.log("\\mathrm{log}_2\\left(x\\right):", JSON.stringify(ce.parse("\\mathrm{log}_2\\left(x\\right)").json));
