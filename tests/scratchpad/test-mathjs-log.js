const { parse } = require('mathjs');
const expr = parse('log(x, 10)');
console.log(expr.compile().evaluate({ x: 100 }));
