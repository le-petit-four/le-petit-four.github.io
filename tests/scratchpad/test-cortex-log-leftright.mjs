import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log("\\operatorname{log}_2\\left(x\\right):", JSON.stringify(ce.parse("\\operatorname{log}_2\\left(x\\right)").json));
