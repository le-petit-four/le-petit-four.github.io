import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log("log(x):", JSON.stringify(ce.parse("\\log(x)").json));
console.log("log x:", JSON.stringify(ce.parse("\\log x").json));
console.log("log 2x:", JSON.stringify(ce.parse("\\log 2x").json));
console.log("log(2x):", JSON.stringify(ce.parse("\\log(2x)").json));
console.log("log_2 x:", JSON.stringify(ce.parse("\\log_2 x").json));
console.log("log_2(x):", JSON.stringify(ce.parse("\\log_2(x)").json));
