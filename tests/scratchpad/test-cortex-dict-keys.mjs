import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();

// In cortex 0.80.0, to extend the latex dictionary:
ce.latexOptions = {
    ...ce.latexOptions,
    parseDictionary: [
        // ??? let's just see if parseDictionary exists
    ]
}
console.log(Object.keys(ce.latexOptions || {}));
