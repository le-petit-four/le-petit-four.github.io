import { parseExpression } from './src/engine/evaluator.ts';

const res = parseExpression(["Add", ["Power", "x", 2], ["Sin", "x"]]);
console.log(res);

const res2 = parseExpression(["Matrix", ["List", ["List", 1, 2], ["List", 3, 4]]]);
console.log(res2);
