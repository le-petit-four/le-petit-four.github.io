import { parse } from 'mathjs';

function classifyEquation(mathjsString: string) {
  try {
    const node = parse(mathjsString);
    if (node.isOperatorNode && node.op === '==') {
      const left = node.args[0];
      const right = node.args[1];

      if (left.isSymbolNode && left.name === 'y') {
        return { type: 'explicit-y', evalNode: right };
      } else if (left.isSymbolNode && left.name === 'x') {
        return { type: 'explicit-x', evalNode: right };
      } else {
        // Implicit: Left - Right
        const implicitNode = parse(`(${left.toString()}) - (${right.toString()})`);
        return { type: 'implicit', evalNode: implicitNode };
      }
    } else {
      // Just an expression like x^2, treat as y = x^2
      return { type: 'explicit-y', evalNode: node };
    }
  } catch (e) {
    return { type: 'error', message: e.message };
  }
}

console.log(classifyEquation('y == sin(x)'));
console.log(classifyEquation('x == sin(y)'));
console.log(classifyEquation('x^2 + y^2 == 25'));
console.log(classifyEquation('sin(x)'));
