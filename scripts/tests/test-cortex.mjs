import { ComputeEngine, LatexSyntax, LATEX_DICTIONARY } from '@cortex-js/compute-engine';

const ce = new ComputeEngine({
  latexSyntax: new LatexSyntax({
    dictionary: [
      ...LATEX_DICTIONARY,
      {
        latexTrigger: ['\\manifoldInt'],
        parse: (parser) => {
          const lower = parser.parseGroup();
          const upper = parser.parseGroup();
          const integrand = parser.parseGroup();
          const diffVar = parser.parseGroup();
          return ['Integrate', integrand || 'Nothing', ['Tuple', diffVar || 'Nothing', lower || 'Nothing', upper || 'Nothing']];
        }
      },
      {
        latexTrigger: ['\\manifoldLog'],
        parse: (parser) => {
          const base = parser.parseGroup();
          const val = parser.parseGroup();
          if (!base || base === 'Nothing') {
            return ['Log', val || 'Nothing'];
          }
          return ['Log', val || 'Nothing', base];
        }
      }
    ]
  })
});

console.log(JSON.stringify(ce.parse('\\manifoldInt{0}{1}{x^2}{x}').json));
console.log(JSON.stringify(ce.parse('\\manifoldLog{2}{x}').json));
console.log(JSON.stringify(ce.parse('\\manifoldLog{}{x}').json));
