import { ComputeEngine } from '@cortex-js/compute-engine';

const ce = new ComputeEngine();

console.log("Full integral:", JSON.stringify(ce.parse('\\int_{0}^{1} x \\, dx').json));
console.log("Missing d (deleted d):", JSON.stringify(ce.parse('\\int_{0}^{1} x \\, x').json));
console.log("Missing dx entirely:", JSON.stringify(ce.parse('\\int_{0}^{1} x').json));
console.log("Deleted \\int but kept dx:", JSON.stringify(ce.parse('_{0}^{1} x \\, dx').json));
