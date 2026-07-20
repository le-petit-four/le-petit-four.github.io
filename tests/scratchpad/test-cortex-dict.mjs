import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
ce.latexDictionary = [
  ...ce.latexDictionary,
  {
    name: 'Log',
    trigger: ['\\mathrm', '{', 'l', 'o', 'g', '}'],
  }
];

console.log("mathrm log(x):", JSON.stringify(ce.parse("\\mathrm{log}(x)").json));
console.log("mathrm log x:", JSON.stringify(ce.parse("\\mathrm{log} x").json));
console.log("mathrm log_2 x:", JSON.stringify(ce.parse("\\mathrm{log}_2 x").json));
