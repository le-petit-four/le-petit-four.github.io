import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log("log(x):", JSON.stringify(ce.parse("\\log(x)").json));
console.log("log x:", JSON.stringify(ce.parse("\\log x").json));
console.log("mathrm log(x):", JSON.stringify(ce.parse("\\mathrm{log}(x)").json));
console.log("mathrm log x:", JSON.stringify(ce.parse("\\mathrm{log} x").json));
