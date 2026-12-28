import { useState, useEffect } from 'react';
import { usePresence } from '../../../shared/motion/usePresence';
import { X, Palette, Activity, Grid, Compass, Cpu, RotateCcw, Check, Sparkles } from 'lucide-react';
import type { VisualSettings } from '../hooks/useVisualSettings';
import { formatNumber } from '../engine/numberFormatter';

interface VisualSettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  settings: VisualSettings;
  updateSetting: <K extends keyof VisualSettings>(key: K, value: VisualSettings[K]) => void;
  resetToDefaults: () => void;
  initialTab?: TabType;
}

type TabType = 'appearance' | 'animation' | 'grid' | 'vectors' | 'performance';

export default function VisualSettingsDrawer({
  isOpen,
  onClose,
  settings,
  updateSetting,
  resetToDefaults,
  initialTab = 'appearance',
}: VisualSettingsDrawerProps) {
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);

  // Sync activeTab when initialTab changes or drawer opens
  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const { mounted, leaving } = usePresence(isOpen);
  if (!mounted) return null;

  return (
    <div className="fixed inset-0 z-[100] flex justify-end pointer-events-none" inert={leaving}>
      {/* Main Drawer Floating Side Panel */}
      <div className={`w-[420px] max-w-[calc(100vw-2rem)] h-[calc(100dvh-2rem)] my-4 mr-4 bg-surface/95 backdrop-blur-md border border-border flex flex-col shadow-2xl rounded-2xl pointer-events-auto overflow-hidden ${
        leaving ? 'pop pop-from-right pop-slow pop-closed' : 'pop pop-from-right pop-slow'
      }`}>
        {/* Header */}
        <div className="p-5 border-b border-border flex items-center justify-between bg-surface/90">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary/10 text-primary">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="font-serif font-semibold text-lg leading-tight text-text-primary">Visual preferences</h2>
              <p className="text-xs text-text-secondary">Customize rendering, theme & graph options</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={resetToDefaults}
              title="Reset all settings to default"
              className="p-2 touch:min-h-11 touch:min-w-11 touch:justify-center text-text-secondary hover:text-primary hover:bg-surface-hover rounded-lg transition-colors flex items-center gap-1 text-xs"
            >
              <RotateCcw size={16} />
              <span className="hidden sm:inline">Reset</span>
            </button>
            <button
              aria-label="Close visual preferences"
              onClick={onClose}
              className="p-2 touch:size-11 touch:grid touch:place-items-center text-text-secondary hover:text-text-primary hover:bg-surface-hover rounded-lg transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap border-b border-border bg-background/40 p-2 gap-1.5 shrink-0">
          <button
            onClick={() => setActiveTab('appearance')}
            className={`flex-1 min-w-[fit-content] sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 touch:min-h-11 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'appearance' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-secondary hover:bg-surface-hover'
            }`}
          >
            <Palette size={14} /> Appearance
          </button>
          <button
            onClick={() => setActiveTab('animation')}
            className={`flex-1 min-w-[fit-content] sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 touch:min-h-11 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'animation' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-secondary hover:bg-surface-hover'
            }`}
          >
            <Activity size={14} /> Animation
          </button>
          <button
            onClick={() => setActiveTab('grid')}
            className={`flex-1 min-w-[fit-content] sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 touch:min-h-11 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'grid' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-secondary hover:bg-surface-hover'
            }`}
          >
            <Grid size={14} /> Grid & axes
          </button>
          <button
            onClick={() => setActiveTab('vectors')}
            className={`flex-1 min-w-[fit-content] sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 touch:min-h-11 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'vectors' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-secondary hover:bg-surface-hover'
            }`}
          >
            <Compass size={14} /> Vector fields
          </button>
          <button
            onClick={() => setActiveTab('performance')}
            className={`flex-1 min-w-[fit-content] sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 touch:min-h-11 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'performance' ? 'bg-primary/20 text-primary border border-primary/30' : 'text-text-secondary hover:bg-surface-hover'
            }`}
          >
            <Cpu size={14} /> Engine
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: APPEARANCE */}
          {activeTab === 'appearance' && (
            <div className="space-y-6">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-3">Color theme</label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'light', name: 'Shop window', bg: '#fbf5ea', border: '#eedfcb', preview: '#ffffff' },
                    { id: 'dark', name: 'Night bakery', bg: '#1e1714', border: '#3c2f28', preview: '#2a201b' },
                    { id: 'oled', name: 'Midnight', bg: '#000000', border: '#2a211c', preview: '#0d0a08' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => updateSetting('theme', t.id as any)}
                      className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all text-left ${
                        settings.theme === t.id
                          ? 'border-primary ring-2 ring-primary/40 bg-primary/5'
                          : 'border-border hover:border-text-secondary/50 bg-background/50'
                      }`}
                    >
                      <div className="w-full h-10 rounded-lg flex items-center justify-center relative overflow-hidden border border-border shadow-xs" style={{ backgroundColor: t.bg }}>
                        <div className="w-4 h-4 rounded-full border border-primary/60" style={{ backgroundColor: t.preview }} />
                        {settings.theme === t.id && (
                          <div className="absolute top-1 right-1 bg-primary text-on-primary rounded-full p-0.5">
                            <Check size={10} />
                          </div>
                        )}
                      </div>
                      <span className="text-xs font-medium text-text-primary">{t.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-border flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-medium text-text-primary">High contrast mode</h4>
                  <p className="text-xs text-text-secondary">Emphasize graph grid lines and elements</p>
                </div>
                <button
                  role="switch"
                  aria-label="High contrast mode"
                  aria-checked={!!settings.highContrast}
                  onClick={() => updateSetting('highContrast', !settings.highContrast)}
                  className={`w-12 h-6 rounded-full p-1 transition-colors ${
                    settings.highContrast ? 'bg-primary' : 'bg-surface-hover'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      settings.highContrast ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="pt-4 border-t border-border flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-medium text-text-primary">Hole markers</h4>
                  <p className="text-xs text-text-secondary">Open circles where a curve leaves out a point, such as sin(x)/x at 0</p>
                </div>
                <button
                  role="switch"
                  aria-label="Hole markers"
                  aria-checked={!!settings.showHoleMarkers}
                  onClick={() => updateSetting('showHoleMarkers', !settings.showHoleMarkers)}
                  className={`w-12 h-6 shrink-0 rounded-full p-1 transition-colors ${
                    settings.showHoleMarkers ? 'bg-primary' : 'bg-surface-hover'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      settings.showHoleMarkers ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: ANIMATION & TRANSFORMED GRID */}
          {activeTab === 'animation' && (
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-text-primary">Transformation duration</label>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                    {(settings.matrixAnimationDuration / 1000).toFixed(1)}s
                  </span>
                </div>
                <input
                  type="range"
                  min="500"
                  max="5000"
                  step="100"
                  value={settings.matrixAnimationDuration}
                  onChange={(e) => updateSetting('matrixAnimationDuration', Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-text-secondary mt-1">
                  <span>Fast (0.5s)</span>
                  <span>Normal (1.5s)</span>
                  <span>Slow (5.0s)</span>
                </div>
              </div>

              <div className="pt-4 border-t border-border">
                <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-3">Animation easing curve</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'cubic', label: 'Cubic smooth' },
                    { id: 'linear', label: 'Linear constant' },
                    { id: 'smoothstep', label: 'Smoothstep' },
                  ].map((e) => (
                    <button
                      key={e.id}
                      onClick={() => updateSetting('matrixEasing', e.id as any)}
                      className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                        settings.matrixEasing === e.id
                          ? 'bg-primary/20 text-primary border-primary/50'
                          : 'border-border text-text-secondary hover:bg-surface-hover'
                      }`}
                    >
                      {e.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-border">
                <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-3">Transformed grid subdivisions</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'sparse', label: 'Sparse (2x)' },
                    { id: 'normal', label: 'Standard (1x)' },
                    { id: 'dense', label: 'Dense (0.5x)' },
                  ].map((sub) => (
                    <button
                      key={sub.id}
                      onClick={() => updateSetting('matrixGridSubdivisions', sub.id as any)}
                      className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                        settings.matrixGridSubdivisions === sub.id
                          ? 'bg-primary/20 text-primary border-primary/50'
                          : 'border-border text-text-secondary hover:bg-surface-hover'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-border">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-text-primary">Transformed grid opacity</label>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                    {Math.round(settings.matrixGridOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={settings.matrixGridOpacity}
                  onChange={(e) => updateSetting('matrixGridOpacity', Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer"
                />
              </div>

              <div className="pt-4 border-t border-border flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-medium text-text-primary">Highlight basis vectors (î & ĵ)</h4>
                  <p className="text-xs text-text-secondary">Draw transformed unit vectors (1,0) and (0,1)</p>
                </div>
                <button
                  role="switch"
                  aria-label="Highlight basis vectors"
                  aria-checked={!!settings.matrixShowBasisVectors}
                  onClick={() => updateSetting('matrixShowBasisVectors', !settings.matrixShowBasisVectors)}
                  className={`w-12 h-6 rounded-full p-1 transition-colors ${
                    settings.matrixShowBasisVectors ? 'bg-primary' : 'bg-surface-hover'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      settings.matrixShowBasisVectors ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: GRID & AXES */}
          {activeTab === 'grid' && (
            <div className="space-y-6">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-3">Aspect ratio mode</label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { id: 'square', label: '1:1 square lock', desc: 'Equal X & Y unit length ratio' },
                    { id: 'free', label: 'Free stretch', desc: 'Fits canvas aspect ratio' },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      onClick={() => updateSetting('aspectRatioMode', mode.id as any)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        settings.aspectRatioMode === mode.id
                          ? 'border-primary ring-2 ring-primary/40 bg-primary/5'
                          : 'border-border hover:border-text-secondary/50 bg-background/50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-text-primary">{mode.label}</div>
                      <div className="text-[10px] text-text-secondary mt-1">{mode.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-border">
                <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-3">Grid lines visibility</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'both', label: 'Major & minor', desc: 'Show primary and 1/4x minor grid lines' },
                    { id: 'major', label: 'Major only', desc: 'Show primary grid lines only' },
                    { id: 'minor', label: 'Minor only', desc: 'Show 1/4x minor grid lines only' },
                    { id: 'none', label: 'Hidden', desc: 'Hide all grid lines' },
                  ].map((gm) => (
                    <button
                      key={gm.id}
                      onClick={() => updateSetting('gridMode', gm.id as any)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        settings.gridMode === gm.id
                          ? 'border-primary ring-2 ring-primary/40 bg-primary/5'
                          : 'border-border hover:border-text-secondary/50 bg-background/50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-text-primary">{gm.label}</div>
                      <div className="text-[10px] text-text-secondary mt-0.5">{gm.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-border">
                <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-3">Grid line density</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'subdued', label: 'Subdued' },
                    { id: 'normal', label: 'Normal' },
                    { id: 'dense', label: 'Dense' },
                  ].map((gd) => (
                    <button
                      key={gd.id}
                      onClick={() => updateSetting('gridDensity', gd.id as any)}
                      className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                        settings.gridDensity === gd.id
                          ? 'bg-primary/20 text-primary border-primary/50'
                          : 'border-border text-text-secondary hover:bg-surface-hover'
                      }`}
                    >
                      {gd.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-border">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-text-primary">Grid line opacity</label>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                    {Math.round(settings.gridOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={settings.gridOpacity}
                  onChange={(e) => updateSetting('gridOpacity', Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer"
                />
              </div>

              <div className="pt-4 border-t border-border">
                <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-3">Axis labels mode</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'default', label: 'Default' },
                    { id: 'sparse', label: 'Sparse' },
                    { id: 'none', label: 'Hidden' },
                  ].map((ld) => (
                    <button
                      key={ld.id}
                      onClick={() => updateSetting('labelDensity', ld.id as any)}
                      className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                        settings.labelDensity === ld.id || (ld.id === 'default' && (settings.labelDensity as string) === 'major')
                          ? 'bg-primary/20 text-primary border-primary/50'
                          : 'border-border text-text-secondary hover:bg-surface-hover'
                      }`}
                    >
                      {ld.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-border">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <label className="text-sm font-semibold text-text-primary block">Scientific notation</label>
                    <span className="text-[11px] text-text-secondary">Auto-switch large and tiny values to 1eN</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Scientific notation"
                    aria-checked={!!settings.enableScientificNotation}
                    onClick={() => updateSetting('enableScientificNotation', !settings.enableScientificNotation)}
                    className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                      settings.enableScientificNotation ? 'bg-primary' : 'bg-surface-hover border border-border'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        settings.enableScientificNotation ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {settings.enableScientificNotation && (
                  <div className="mt-3 space-y-3">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Scientific notation threshold
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { val: 1000, label: '10³', desc: '1e3' },
                        { val: 10000, label: '10⁴', desc: '1e4' },
                        { val: 100000, label: '10⁵', desc: '1e5' },
                        { val: 1000000, label: '10⁶', desc: '1e6' },
                      ].map((t) => (
                        <button
                          key={t.val}
                          onClick={() => updateSetting('scientificNotationThreshold', t.val)}
                          className={`py-2 px-2 rounded-lg text-xs font-medium border flex flex-col items-center justify-center transition-colors ${
                            settings.scientificNotationThreshold === t.val
                              ? 'bg-primary/20 text-primary border-primary/50 font-bold'
                              : 'border-border text-text-secondary hover:bg-surface-hover'
                          }`}
                        >
                          <span>{t.label}</span>
                          <span className="text-[9px] opacity-75">{t.desc}</span>
                        </button>
                      ))}
                    </div>

                    {/* Format Preview Box */}
                    <div className="p-3 bg-background/60 border border-border rounded-xl space-y-1.5 text-xs font-mono">
                      <div className="text-[10px] uppercase font-sans font-semibold text-text-secondary mb-1">Number format preview</div>
                      <div className="flex justify-between text-text-primary">
                        <span className="text-text-secondary font-sans">1,250:</span>
                        <span className="font-bold text-primary">
                          {formatNumber(1250, {
                            enableScientificNotation: settings.enableScientificNotation,
                            scientificNotationThreshold: settings.scientificNotationThreshold,
                          })}
                        </span>
                      </div>
                      <div className="flex justify-between text-text-primary">
                        <span className="text-text-secondary font-sans">2,500,000:</span>
                        <span className="font-bold text-primary">
                          {formatNumber(2500000, {
                            enableScientificNotation: settings.enableScientificNotation,
                            scientificNotationThreshold: settings.scientificNotationThreshold,
                          })}
                        </span>
                      </div>
                      <div className="flex justify-between text-text-primary">
                        <span className="text-text-secondary font-sans">0.00012:</span>
                        <span className="font-bold text-primary">
                          {formatNumber(0.00012, {
                            enableScientificNotation: settings.enableScientificNotation,
                            scientificNotationThreshold: settings.scientificNotationThreshold,
                          })}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: VECTOR FIELDS */}
          {activeTab === 'vectors' && (
            <div className="space-y-6">
              {/* Category 1: Per-Cell Vector Options Info */}
              <div className="p-3 bg-primary/5 border border-primary/20 rounded-xl space-y-2 text-xs">
                <div className="flex items-center justify-between font-bold text-primary">
                  <span>Per-cell vector controls</span>
                  <span className="text-[9px] font-mono uppercase bg-primary/20 text-primary px-1.5 py-0.5 rounded">Row popover</span>
                </div>
                <p className="text-text-secondary text-[11px] leading-relaxed">
                  Vector display modes (<strong>Single</strong> vs <strong>Field</strong>) and individual arrow <strong>Length scale</strong> can be customized per expression row using the arrow popover next to each vector cell.
                </p>
              </div>

              {/* Category 2: Global Constant Vector Default */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-2">Default constant vector display</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'origin', label: 'Single vector (origin)', desc: 'Singular position vector from (0,0) at true mathematical length' },
                    { id: 'field', label: 'Grid vector field', desc: 'Repeated vector field sampling on grid' },
                  ].map((cv) => (
                    <button
                      key={cv.id}
                      onClick={() => updateSetting('constantVectorMode', cv.id as any)}
                      className={`p-2.5 rounded-lg text-left border transition-colors flex flex-col justify-between ${
                        settings.constantVectorMode === cv.id
                          ? 'bg-primary/20 text-primary border-primary/50 font-medium'
                          : 'border-border text-text-secondary hover:bg-surface-hover'
                      }`}
                    >
                      <span className="text-xs font-medium text-text-primary">{cv.label}</span>
                      <span className="text-[10px] text-text-secondary mt-1">{cv.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Category 3: Global Vector Field Settings */}
              <div className="pt-4 border-t border-border space-y-6">
                <div className="text-xs font-semibold uppercase tracking-wider text-text-secondary">Global field defaults</div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium text-text-primary">Global default length scale</label>
                    <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                      {settings.vectorLengthScale.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.05"
                    max="2.0"
                    step="0.05"
                    value={settings.vectorLengthScale}
                    onChange={(e) => updateSetting('vectorLengthScale', Number(e.target.value))}
                    className="w-full accent-primary cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium text-text-primary">Sampling grid spacing</label>
                    <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                      {settings.vectorGridStep.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="1.5"
                    step="0.05"
                    value={settings.vectorGridStep}
                    onChange={(e) => updateSetting('vectorGridStep', Number(e.target.value))}
                    className="w-full accent-primary cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-text-secondary mt-1">
                    <span>Ultra dense (0.2x)</span>
                    <span>Standard (1.0x)</span>
                    <span>Sparse (1.5x)</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-medium text-text-primary">Normalize vectors</h4>
                    <p className="text-xs text-text-secondary">Force all vector arrows to a uniform length</p>
                  </div>
                  <button
                    role="switch"
                    aria-label="Normalize vectors"
                    aria-checked={!!settings.vectorNormalize}
                    onClick={() => updateSetting('vectorNormalize', !settings.vectorNormalize)}
                    className={`w-12 h-6 rounded-full p-1 transition-colors ${
                      settings.vectorNormalize ? 'bg-primary' : 'bg-surface-hover'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform ${
                        settings.vectorNormalize ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-3">Vector length mode</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'grid-relative', label: 'Grid relative (adaptive)', desc: 'Scales with zoom so constant fields remain visible' },
                      { id: 'absolute', label: 'Math absolute', desc: 'Strict coordinate space length displacement' },
                    ].map((lm) => (
                      <button
                        key={lm.id}
                        onClick={() => updateSetting('vectorLengthMode', lm.id as any)}
                        className={`p-2.5 rounded-lg text-left border transition-colors flex flex-col justify-between ${
                          settings.vectorLengthMode === lm.id
                            ? 'bg-primary/20 text-primary border-primary/50 font-medium'
                            : 'border-border text-text-secondary hover:bg-surface-hover'
                        }`}
                      >
                        <span className="text-xs font-medium text-text-primary">{lm.label}</span>
                        <span className="text-[10px] text-text-secondary mt-1">{lm.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-3">Vector color mapping</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'monochrome', label: 'Expression color' },
                      { id: 'magnitude', label: 'Magnitude heatmap' },
                    ].map((cm) => (
                      <button
                        key={cm.id}
                        onClick={() => updateSetting('vectorColorMode', cm.id as any)}
                        className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                          settings.vectorColorMode === cm.id
                            ? 'bg-primary/20 text-primary border-primary/50'
                            : 'border-border text-text-secondary hover:bg-surface-hover'
                        }`}
                      >
                        {cm.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-medium text-text-primary">Vector tip coordinates</h4>
                    <p className="text-xs text-text-secondary">Show coordinate label (x,y) at singular vector tips</p>
                  </div>
                  <button
                    role="switch"
                    aria-label="Vector tip coordinates"
                    aria-checked={!!settings.showVectorLabels}
                    onClick={() => updateSetting('showVectorLabels', !settings.showVectorLabels)}
                    className={`w-12 h-6 rounded-full p-1 transition-colors ${
                      settings.showVectorLabels ? 'bg-primary' : 'bg-surface-hover'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform ${
                        settings.showVectorLabels ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: PERFORMANCE */}
          {activeTab === 'performance' && (
            <div className="space-y-6">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-3">WebGL canvas resolution scale</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 0.75, label: '0.75x' },
                    { id: 1.0, label: '1.0x Native' },
                    { id: 1.5, label: '1.5x' },
                    { id: 2.0, label: '2.0x HiDPI' },
                  ].map((res) => (
                    <button
                      key={res.id}
                      onClick={() => updateSetting('resolutionScale', res.id)}
                      className={`py-2 px-2 rounded-lg text-xs font-medium border text-center transition-colors ${
                        settings.resolutionScale === res.id
                          ? 'bg-primary/20 text-primary border-primary/50'
                          : 'border-border text-text-secondary hover:bg-surface-hover'
                      }`}
                    >
                      {res.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-border flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-medium text-text-primary">WebGL anti-aliasing (AA)</h4>
                  <p className="text-xs text-text-secondary">Enable smooth anti-aliased geometry rendering</p>
                </div>
                <button
                  role="switch"
                  aria-label="WebGL anti-aliasing"
                  aria-checked={!!settings.antiAliasing}
                  onClick={() => updateSetting('antiAliasing', !settings.antiAliasing)}
                  className={`w-12 h-6 rounded-full p-1 transition-colors ${
                    settings.antiAliasing ? 'bg-primary' : 'bg-surface-hover'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      settings.antiAliasing ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border bg-surface flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-primary text-on-primary font-medium text-sm hover:bg-primary-hover transition-colors shadow-lg shadow-primary/25"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
