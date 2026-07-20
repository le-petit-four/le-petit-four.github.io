import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
console.log("\\ln x:", JSON.stringify(ce.parse('\\ln x').json));
console.log("\\log x:", JSON.stringify(ce.parse('\\log x').json));
console.log("\\log_{10} x:", JSON.stringify(ce.parse('\\log_{10} x').json));
console.log("\\log_{2} x:", JSON.stringify(ce.parse('\\log_{2} x').json));
