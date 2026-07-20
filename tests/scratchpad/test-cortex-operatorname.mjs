import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log("operatorname log_2(x):", JSON.stringify(ce.parse("\\operatorname{log}_2(x)").json));
console.log("operatorname log(x):", JSON.stringify(ce.parse("\\operatorname{log}(x)").json));
console.log("operatorname log 2x:", JSON.stringify(ce.parse("\\operatorname{log} 2x").json));
