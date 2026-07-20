import { ComputeEngine } from '@cortex-js/compute-engine';

const ce = new ComputeEngine();

console.log("integral:", JSON.stringify(ce.parse('\\int_{0}^{1} x \\, dx').json));
console.log("sum:", JSON.stringify(ce.parse('\\sum_{i=0}^{10} i').json));
console.log("limit:", JSON.stringify(ce.parse('\\lim_{x \\to 0} x').json));
console.log("log:", JSON.stringify(ce.parse('\\log_{2} 8').json));
