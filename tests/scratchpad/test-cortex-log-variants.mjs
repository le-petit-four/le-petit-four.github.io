import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
const tests = [
  "\\operatorname{log}_2(x)",
  "\\operatorname{log}_2\\left(x\\right)",
  "\\text{log}_2(x)",
  "\\mathit{log}_2(x)",
  "\\mathrm{log}_2 (x)", // with space
  "\\operatorname{log}_{2}(x)"
];
tests.forEach(t => {
  const json = ce.parse(t).json;
  console.log(t, ":", JSON.stringify(json));
  if (Array.isArray(json) && json[0] === 'log_2') {
    console.log("MATCH!");
  }
});
