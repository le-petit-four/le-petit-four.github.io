import { parse } from 'mathjs';
import { parseExpression } from './src/engine/evaluator.ts';

const expr = parseExpression(["Equal", "y", ["Sin", "x"]]);
console.log(expr);

const compiled = parse(expr.mathjsString).compile();
console.log("Evaluate at x=2:", compiled.evaluate({ x: 2, e: Math.E, pi: Math.PI }));
