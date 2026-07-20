import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log("mathrm log_2(x):", JSON.stringify(ce.parse("\\mathrm{log}_2(x)").json));
console.log("mathrm log_2 x:", JSON.stringify(ce.parse("\\mathrm{log}_2 x").json));
