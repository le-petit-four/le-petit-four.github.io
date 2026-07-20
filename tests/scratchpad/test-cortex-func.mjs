import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log("f(x):", JSON.stringify(ce.parse("f(x)").json));
console.log("log_2(x):", JSON.stringify(ce.parse("log_2(x)").json));
console.log("\\operatorname{log}_2(x):", JSON.stringify(ce.parse("\\operatorname{log}_2(x)").json));
