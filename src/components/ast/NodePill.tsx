import { ChevronDown, ChevronUp } from 'lucide-react';
import type { ManifoldNode } from '../../engine/ast';

interface NodePillProps {
  node: ManifoldNode;
  hasChildren: boolean;
  collapsed: boolean;
  isDragging: boolean;
  onToggleCollapse: () => void;
}

/**
 * NodePill Component for rendering individual AST nodes with badge styling and expand/collapse actions.
 */
export default function NodePill({
  node,
  hasChildren,
  collapsed,
  isDragging,
  onToggleCollapse,
}: NodePillProps) {
  const getBadgeStyle = () => {
    switch (node.type) {
      case 'Constant':
        return 'bg-blue-500/15 text-blue-300 border-blue-500/30';
      case 'Symbol':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
      case 'Operator':
        return 'bg-purple-500/15 text-purple-300 border-purple-500/30';
      case 'Assignment':
        return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
      case 'Equation':
        return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
      case 'Function':
        return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
      case 'Matrix':
        return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
      default:
        return 'bg-surface-hover text-text-primary border-border';
    }
  };

  const renderContent = () => {
    switch (node.type) {
      case 'Constant':
        return <span className="font-mono text-xs font-semibold">{String(node.value)}</span>;
      case 'Symbol':
        return <span className="font-mono text-xs font-semibold italic">{node.name}</span>;
      case 'Operator':
        return <span className="font-mono text-xs font-bold text-primary">{node.operator}</span>;
      case 'Assignment':
        return (
          <div className="flex items-center gap-1 font-mono text-xs">
            <span className="italic">{node.name}</span>
            <span className="text-primary font-bold">=</span>
          </div>
        );
      case 'Equation':
        return <span className="font-mono text-xs font-bold text-amber-400">==</span>;
      case 'Function':
        return <span className="font-mono text-xs font-semibold text-cyan-300">{node.fn}()</span>;
      case 'Matrix':
        return (
          <span className="font-mono text-xs font-semibold text-rose-300">
            Vector [{node.elements.length}x{node.elements[0]?.length || 1}]
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="relative inline-block">
      {/* Solid Opaque Backing Layer to 100% hide connector lines passing into node center */}
      <div className="absolute inset-0 rounded-full bg-surface shadow-md" />

      <div
        className={`relative z-10 group flex items-center rounded-full border shadow-lg backdrop-blur-md transition-all cursor-grab active:cursor-grabbing select-none ${getBadgeStyle()} ${
          isDragging ? 'ring-2 ring-primary/50 shadow-2xl scale-[1.03]' : 'hover:border-primary/50'
        }`}
      >
        {/* Main Node Content Segment */}
        <div className="px-3 py-1.5 flex items-center gap-1.5">{renderContent()}</div>

        {/* Segmented Right Toggle Button for Subtrees */}
        {hasChildren && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse();
            }}
            className={`px-2 py-1.5 border-l flex items-center justify-center transition-colors cursor-pointer rounded-r-full ${
              collapsed
                ? 'bg-amber-500/25 border-amber-500/40 text-amber-300 hover:bg-amber-500/35'
                : 'border-border/40 text-text-secondary hover:text-text-primary hover:bg-surface-hover/60'
            }`}
            title={collapsed ? 'Expand subtree' : 'Collapse subtree'}
          >
            {collapsed ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        )}
      </div>
    </div>
  );
}
