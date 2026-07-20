import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log("\\myint{a}{b}:", JSON.stringify(ce.parse("\\myint{a}{b}").json));
console.log("\\myint_{a}^{b}:", JSON.stringify(ce.parse("\\myint_{a}^{b}").json));
