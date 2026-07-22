import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
// Let's look at how to get the latex dictionary
// Usually it's ce.latexOptions.dictionary or something similar.
// Let's just log the properties of ce
console.log("ce keys:", Object.keys(ce));
// Actually Cortex uses a custom latex dictionary via `latexOptions.dictionary` or we can define a custom function.
const _latex = "\\mathrm{log}_2(x)";
console.log("latexOptions:", ce.latexOptions ? Object.keys(ce.latexOptions) : "none");
