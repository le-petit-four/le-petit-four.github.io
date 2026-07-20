const { convertLatexToAsciiMath } = require('mathlive');
console.log('ln x ->', convertLatexToAsciiMath('\\ln(x)'));
console.log('log_2 x ->', convertLatexToAsciiMath('\\log_{2}(x)'));
console.log('log x ->', convertLatexToAsciiMath('\\log(x)'));
