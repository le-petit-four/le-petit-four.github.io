import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import MathInput from './MathInput';
import VisualAST from './VisualAST';
import { parseExpression } from '../engine/evaluator';
import { transformEquation } from '../engine/algebra';
import { describeEngineMessage } from '../messages/engineMessages';

export default function AlgebraSandbox() {
  const [latex, setLatex] = useState<string>('y \\cdot e^x = e^x');
  const [mathJSON, setMathJSON] = useState<any>(null);

  const parseRes = parseExpression(mathJSON, latex);
  const algebraRes = parseRes.mathjsString ? transformEquation(parseRes.mathjsString, latex) : null;

  const presets = [
    { label: 'Underflow cancellation (y · eⁿ = eⁿ)', latex: 'y \\cdot e^x = e^x' },
    { label: 'Polynomial cancellation (y(x²+1) = x²+1)', latex: 'y \\cdot (x^2 + 1) = x^2 + 1' },
    { label: 'Domain restriction (y / x = 2)', latex: '\\frac{y}{x} = 2' },
    { label: 'Explicit path (y = sin x + 2)', latex: 'y = \\sin(x) + 2' },
    { label: 'Log restriction (y = ln(x))', latex: 'y = \\ln(x)' }
  ];

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6 max-w-5xl mx-auto text-text-primary">
      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-border/60 pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="shrink-0 px-2.5 py-1 rounded-md bg-primary/20 text-primary font-mono text-xs font-semibold uppercase tracking-wider">
            CAS & algebra sandbox
          </div>
          <h1 className="font-serif text-2xl font-semibold">Algebraic simplification & domain pipeline</h1>
        </div>
        <p className="text-sm text-text-secondary">
          Test symbolic pre-processing, domain constraint extraction, positive factor cancellation (eˣ &gt; 0), and 3-layer pipeline classification in real time.
        </p>
      </div>

      {/* Input & Presets */}
      <div className="flex flex-col gap-4 bg-surface p-5 rounded-xl border border-border/60 shadow-sm">
        <label className="text-xs font-semibold uppercase text-text-secondary tracking-wider">Test input expression (LaTeX)</label>
        <MathInput
          value={latex}
          onChange={(newLatex, json) => {
            setLatex(newLatex);
            setMathJSON(json);
          }}
        />

        <div className="flex flex-wrap gap-2 pt-2">
          <span className="text-xs text-text-secondary self-center mr-1 font-mono">Presets:</span>
          {presets.map((preset, idx) => (
            <button
              key={idx}
              onClick={() => {
                setLatex(preset.latex);
                setMathJSON(null);
              }}
              className="px-3 py-1.5 touch:min-h-11 rounded-lg text-xs font-medium bg-surface-hover hover:bg-primary/20 hover:text-primary border border-border/60 transition-all cursor-pointer"
              title={`Load preset: ${preset.label}`}
              aria-label={`Load preset ${preset.label}`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Errors if any */}
      {parseRes.error && (
        <div className="flex items-start gap-2 p-4 rounded-xl bg-framboise/10 border border-framboise/30 text-framboise text-sm font-mono">
          <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>Parse error: {describeEngineMessage(parseRes.error)}</span>
        </div>
      )}

      {algebraRes && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left Column: Pipeline Stages & Transformations */}
          <div className="flex flex-col gap-4">
            {/* Pipeline Stage Banner */}
            <div className="p-4 rounded-xl bg-surface border border-border/60 shadow-sm flex flex-col gap-2">
              <span className="text-xs font-semibold uppercase text-text-secondary tracking-wider">Classification stage</span>
              <div className="flex items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider ${
                  algebraRes.pipelineStage === 'explicit-fast-path'
                    ? 'bg-accent/20 text-accent border border-accent/40'
                    : algebraRes.pipelineStage === 'layer-1-cas-simplified'
                    ? 'bg-primary/20 text-primary border border-primary/40'
                    : 'bg-myrtille/20 text-myrtille border border-myrtille/40'
                }`}>
                  {algebraRes.pipelineStage}
                </span>
                <span className="text-xs text-text-secondary font-mono">Plot type: {algebraRes.plotType}</span>
              </div>
            </div>

            {/* Expressions Breakdown */}
            <div className="p-4 rounded-xl bg-surface border border-border/60 shadow-sm flex flex-col gap-3 font-mono text-sm">
              <span className="text-xs font-semibold uppercase text-text-secondary tracking-wider font-sans">Expression pipeline</span>
              
              <div className="flex flex-col gap-1 bg-surface-hover p-2.5 rounded-lg border border-border/40">
                <span className="text-xs text-text-secondary">MathJS canonical form:</span>
                <span className="text-myrtille font-semibold">{algebraRes.canonicalMathJS}</span>
              </div>

              <div className="flex flex-col gap-1 bg-surface-hover p-2.5 rounded-lg border border-border/40">
                <span className="text-xs text-text-secondary">Layer 1 simplified form:</span>
                <span className="text-accent font-semibold">{algebraRes.simplifiedMathJS}</span>
              </div>

              <div className="flex flex-col gap-1 bg-surface-hover p-2.5 rounded-lg border border-border/40">
                <span className="text-xs text-text-secondary">Evaluator output string:</span>
                <span className="text-primary font-semibold">{algebraRes.evalString}</span>
              </div>
            </div>

            {/* Factor analysis Card */}
            <div className="p-4 rounded-xl bg-surface border border-border/60 shadow-sm flex flex-col gap-3">
              <span className="text-xs font-semibold uppercase text-text-secondary tracking-wider">Factor analysis (exp(h(x, y)) &gt; 0)</span>
              
              {algebraRes.factorAnalysis.canceledFactors.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <div className="text-xs text-accent font-medium flex items-center gap-1.5">
                    <span>✓</span> Canceled strictly positive factor(s):
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {algebraRes.factorAnalysis.canceledFactors.map((factor, i) => (
                      <span key={i} className="px-2.5 py-1 rounded bg-accent/10 border border-accent/30 text-accent font-mono text-xs font-bold">
                        {factor}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-text-secondary italic">No non-zero positive exponential factor cancellations detected.</div>
              )}
            </div>
          </div>

          {/* Right Column: Domain Constraints & Visual AST */}
          <div className="flex flex-col gap-4">
            {/* Domain Constraints */}
            <div className="p-4 rounded-xl bg-surface border border-border/60 shadow-sm flex flex-col gap-3">
              <span className="text-xs font-semibold uppercase text-text-secondary tracking-wider">Domain restrictions mask</span>
              {algebraRes.domainConstraints.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {algebraRes.domainConstraints.map((constraint, i) => (
                    <div key={i} className="p-2.5 rounded-lg bg-citron/10 border border-citron/30 text-text-primary font-mono text-xs flex items-center justify-between">
                      <span>{constraint.description}</span>
                      <span className="uppercase text-[10px] font-sans font-semibold px-1.5 py-0.5 rounded bg-citron/20">{constraint.type}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-text-secondary italic">{'No implicit domain restrictions detected (entire real domain ℝ²).'}</div>
              )}
            </div>

            {/* Visual AST */}
            <div className="p-4 rounded-xl bg-surface border border-border/60 shadow-sm flex flex-col gap-3 overflow-auto max-h-[360px]">
              <span className="text-xs font-semibold uppercase text-text-secondary tracking-wider flex-shrink-0">Simplified AST Tree</span>
              <div className="overflow-auto flex-1 flex justify-center items-start">
                <VisualAST node={algebraRes.simplifiedNode} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
