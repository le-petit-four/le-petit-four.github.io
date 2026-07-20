import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log("log_{}(x):", JSON.stringify(ce.parse("\\log_{}(x)").json));
console.log("log_{} x:", JSON.stringify(ce.parse("\\log_{} x").json));
