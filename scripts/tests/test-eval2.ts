import { parseExpression } from './src/engine/evaluator.ts';

console.log(parseExpression(["Equal", "y", ["Sin", "x"]]));
console.log(parseExpression(["Equal", "y", ["Divide", ["Power", "x", 2], 10]]));
console.log(parseExpression(["Rational", 1, 2]));
