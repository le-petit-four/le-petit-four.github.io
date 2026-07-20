import { ComputeEngine } from '@cortex-js/compute-engine';
const ce = new ComputeEngine();
// Let's assume mathlive outputs a macro with missing args, like \manifoldInt{0}{1}{x}
try {
  ce.parse('\\manifoldInt{0}{1}{x}');
} catch (e) {
  console.log(e.message);
}
