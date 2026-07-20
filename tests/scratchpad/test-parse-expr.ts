import { parseExpression } from './src/engine/evaluator.ts';

console.log('["Log", "x"] ->', JSON.stringify(parseExpression(["Log", "x"])));
console.log('["Log", "x", 10] ->', JSON.stringify(parseExpression(["Log", "x", 10])));
