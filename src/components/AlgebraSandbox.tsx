import { useState } from 'react';
import MathInput from './MathInput';
import VisualAST from './VisualAST';
import { parseExpression } from '../engine/evaluator';
import { transformEquation } from '../engine/algebra';

export default function AlgebraSandbox() {
  const [latex, setLatex] = useState<string>('y \\cdot e^x = e^x');
  const [mathJSON, setMathJSON] = useState<any>(null);

  const parseRes = parseExpression(mathJSON, latex);
  const algebraRes = parseRes.mathjsString ? transformEquation(parseRes.mathjsString, latex) : null;

  const presets = [
    { label: 'Underflow Cancellation (y · eⁿ = eⁿ)', latex: 'y \\cdot e^x = e^x' },
    { label: 'Polynomial Cancellation (y(x²+1) = x²+1)', latex: 'y \\cdot (x^2 + 1) = x^2 + 1' },
    { label: 'Domain Restriction (y / x = 2)', latex: '\\frac{y}{x} = 2' },
    { label: 'Explicit Path (y = sin x + 2)', latex: 'y = \\sin(x) + 2' },
    { label: 'Log Restriction (y = ln(x))', latex: 'y = \\ln(x)' }
  ];

  return (
    <div className="flex flex-col gap-6 p-6 max-w-5xl mx-auto text-text-primary">
      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-border/60 pb-4">
        <div className="flex items-center gap-3">
          <div className="px-2.5 py-1 rounded-md bg-purple-500/20 text-purple-400 font-mono text-xs font-semibold uppercase tracking-wider">
            CAS & Algebra Sandbox
          </div>
          <h1 className="text-2xl font-bold">Algebraic Simplification & Domain Pipeline</h1>
        </div>
        <p className="text-sm text-text-secondary">
          Test symbolic pre-processing, domain constraint extraction, positive factor cancellation (\(e^x &gt; 0\)), and 3-layer pipeline classification in real time.
        </p>
      </div>

      {/* Input & Presets */}
      <div className="flex flex-col gap-4 bg-surface p-5 rounded-xl border border-border/60 shadow-sm">
        <label className="text-xs font-semibold uppercase text-text-secondary tracking-wider">Test Input Expression (LaTeX)</label>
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
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-surface-hover hover:bg-purple-500/20 hover:text-purple-300 border border-border/60 transition-all cursor-pointer"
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
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm font-mono">
          ⚠️ Parse Error: {parseRes.error}
        </div>
      )}

      {algebraRes && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left Column: Pipeline Stages & Transformations */}
          <div className="flex flex-col gap-4">
            {/* Pipeline Stage Banner */}
            <div className="p-4 rounded-xl bg-surface border border-border/60 shadow-sm flex flex-col gap-2">
              <span className="text-xs font-semibold uppercase text-text-secondary tracking-wider">Classification Stage</span>
              <div className="flex items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider ${
                  algebraRes.pipelineStage === 'explicit-fast-path'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                    : algebraRes.pipelineStage === 'layer-1-cas-simplified'
                    ? 'bg-purple-500/20 text-purple-400 border border-purple-500/40'
                    : 'bg-blue-500/20 text-blue-400 border border-blue-500/40'
                }`}>
                  {algebraRes.pipelineStage}
                </span>
                <span className="text-xs text-text-secondary font-mono">Plot Type: {algebraRes.plotType}</span>
              </div>
            </div>

            {/* Expressions Breakdown */}
            <div className="p-4 rounded-xl bg-surface border border-border/60 shadow-sm flex flex-col gap-3 font-mono text-sm">
              <span className="text-xs font-semibold uppercase text-text-secondary tracking-wider font-sans">Expression Pipeline</span>
              
              <div className="flex flex-col gap-1 bg-surface-hover p-2.5 rounded-lg border border-border/40">
                <span className="text-xs text-text-secondary">MathJS Canonical Form:</span>
                <span className="text-blue-300 font-semibold">{algebraRes.canonicalMathJS}</span>
              </div>

              <div className="flex flex-col gap-1 bg-surface-hover p-2.5 rounded-lg border border-border/40">
                <span className="text-xs text-text-secondary">Layer 1 Simplified Form:</span>
                <span className="text-emerald-300 font-semibold">{algebraRes.simplifiedMathJS}</span>
              </div>

              <div className="flex flex-col gap-1 bg-surface-hover p-2.5 rounded-lg border border-border/40">
                <span className="text-xs text-text-secondary">Evaluator Output String:</span>
                <span className="text-purple-300 font-semibold">{algebraRes.evalString}</span>
              </div>
            </div>

            {/* Factor Analysis Card */}
            <div className="p-4 rounded-xl bg-surface border border-border/60 shadow-sm flex flex-col gap-3">
              <span className="text-xs font-semibold uppercase text-text-secondary tracking-wider">Factor Analysis (\(e^{'{h(x,y)}'} &gt; 0\))</span>
              
              {algebraRes.factorAnalysis.canceledFactors.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <div className="text-xs text-emerald-400 font-medium flex items-center gap-1.5">
                    <span>✓</span> Canceled Strictly Positive Factor(s):
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {algebraRes.factorAnalysis.canceledFactors.map((factor, i) => (
                      <span key={i} className="px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-mono text-xs font-bold">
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
              <span className="text-xs font-semibold uppercase text-text-secondary tracking-wider">Domain Restrictions Mask</span>
              {algebraRes.domainConstraints.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {algebraRes.domainConstraints.map((constraint, i) => (
                    <div key={i} className="p-2.5 rounded-lg bg-orange-500/10 border border-orange-500/30 text-orange-300 font-mono text-xs flex items-center justify-between">
                      <span>{constraint.description}</span>
                      <span className="uppercase text-[10px] font-sans font-semibold px-1.5 py-0.5 rounded bg-orange-500/20">{constraint.type}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-text-secondary italic">{'No implicit domain restrictions detected (Entire Real Domain ℝ²).'}</div>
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
