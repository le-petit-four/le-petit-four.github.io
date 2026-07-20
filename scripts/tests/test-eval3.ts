import { parse } from 'mathjs';
const compiled = parse('y = sin(x)').compile();
console.log("y = sin(x):", compiled.evaluate({ x: 2 }));

const compiled2 = parse('y == sin(x)').compile();
try {
  console.log("y == sin(x):", compiled2.evaluate({ x: 2 }));
} catch (e) {
  console.log("y == sin(x) threw:", e.message);
}
