import { parse } from 'mathjs';

try {
  const p = parse('x^2 + y^2 = 25');
  console.log('Parsed:', p.toString());
} catch (e) {
  console.log('Error parsing x^2+y^2=25:', e.message);
}

try {
  const p2 = parse('x^2 + y^2 == 25');
  console.log('Parsed ==:', p2.toString());
} catch (e) {
  console.log('Error parsing ==:', e.message);
}
