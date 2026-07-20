import type { ManifoldNode } from '../engine/ast';

interface VisualASTProps {
  node: ManifoldNode;
}

export default function VisualAST({ node }: VisualASTProps) {
  if (!node) return null;

  return (
    <div className="flex justify-center p-4 min-w-max">
      <ASTNodeRenderer node={node} />
    </div>
  );
}

function ASTNodeRenderer({ node }: { node: ManifoldNode }) {
  // Base styling for node pill
  const pillClass = "px-3 py-1.5 rounded-lg text-sm font-mono border whitespace-nowrap shadow-sm";
  let content = null;
  let children: React.ReactNode = null;
  let colorClass = "";

  switch (node.type) {
    case 'Constant':
      content = <span>{node.value}</span>;
      colorClass = "bg-blue-500/10 border-blue-500/30 text-blue-400";
      break;
    case 'Symbol':
      content = <span className="italic">{node.name}</span>;
      colorClass = "bg-purple-500/10 border-purple-500/30 text-purple-400";
      break;
    case 'Operator':
      content = <span><span className="text-xs text-text-secondary uppercase mr-2 tracking-wider">Op</span>{node.operator}</span>;
      colorClass = "bg-emerald-500/10 border-emerald-500/30 text-emerald-400";
      children = (
        <div className="flex gap-4 pt-4 relative">
          {/* Connector lines are handled by a pseudo element in CSS or simply borders.
              For simplicity without complex SVG, we use standard flex gap. */}
          {node.args.map((arg, i) => (
            <div key={i} className="flex flex-col items-center relative">
              {/* Vertical line connecting to parent */}
              <div className="absolute -top-4 w-px h-4 bg-border"></div>
              {/* Horizontal line connecting siblings (rough approximation) */}
              {node.args.length > 1 && (
                <div className={`absolute -top-4 h-px bg-border
                  ${i === 0 ? 'left-[50%] right-0' : i === node.args.length - 1 ? 'left-0 right-[50%]' : 'left-0 right-0'}
                `}></div>
              )}
              <ASTNodeRenderer node={arg} />
            </div>
          ))}
        </div>
      );
      break;
    case 'Assignment':
      content = <span><span className="text-xs text-text-secondary uppercase mr-2 tracking-wider">Assign</span>{node.name}</span>;
      colorClass = "bg-orange-500/10 border-orange-500/30 text-orange-400";
      children = (
        <div className="flex gap-4 pt-4 relative">
          <div className="flex flex-col items-center relative">
            <div className="absolute -top-4 w-px h-4 bg-border"></div>
            <ASTNodeRenderer node={node.value} />
          </div>
        </div>
      );
      break;
    case 'Equation':
      content = <span><span className="text-xs text-text-secondary uppercase mr-2 tracking-wider">Eq</span>=</span>;
      colorClass = "bg-red-500/10 border-red-500/30 text-red-400";
      children = (
        <div className="flex gap-4 pt-4 relative">
          <div className="flex flex-col items-center relative">
            <div className="absolute -top-4 w-px h-4 bg-border"></div>
            <div className="absolute -top-4 h-px bg-border left-[50%] right-0"></div>
            <ASTNodeRenderer node={node.left} />
          </div>
          <div className="flex flex-col items-center relative">
            <div className="absolute -top-4 w-px h-4 bg-border"></div>
            <div className="absolute -top-4 h-px bg-border left-0 right-[50%]"></div>
            <ASTNodeRenderer node={node.right} />
          </div>
        </div>
      );
      break;
    case 'Function':
      content = <span><span className="text-xs text-text-secondary uppercase mr-2 tracking-wider">Fn</span>{node.fn}</span>;
      colorClass = "bg-pink-500/10 border-pink-500/30 text-pink-400";
      children = (
        <div className="flex gap-4 pt-4 relative">
          {node.args.map((arg, i) => (
            <div key={i} className="flex flex-col items-center relative">
              <div className="absolute -top-4 w-px h-4 bg-border"></div>
              {node.args.length > 1 && (
                <div className={`absolute -top-4 h-px bg-border
                  ${i === 0 ? 'left-[50%] right-0' : i === node.args.length - 1 ? 'left-0 right-[50%]' : 'left-0 right-0'}
                `}></div>
              )}
              <ASTNodeRenderer node={arg} />
            </div>
          ))}
        </div>
      );
      break;
    case 'Matrix':
      content = <span><span className="text-xs text-text-secondary uppercase mr-2 tracking-wider">Matrix</span>[{node.elements.length}x{node.elements[0]?.length || 0}]</span>;
      colorClass = "bg-orange-500/10 border-orange-500/30 text-orange-400";
      children = (
        <div className="flex flex-col gap-4 pt-4 relative">
          <div className="absolute -top-4 w-px h-4 bg-border left-[50%]"></div>
          <div className="grid gap-2 border-l-2 border-r-2 border-border/50 px-2 rounded-sm" style={{ gridTemplateColumns: `repeat(${node.elements[0]?.length || 1}, minmax(0, 1fr))` }}>
            {node.elements.map((row, i) => (
              row.map((col, j) => (
                <div key={`${i}-${j}`} className="flex justify-center items-center p-1 bg-surface rounded">
                  <ASTNodeRenderer node={col} />
                </div>
              ))
            ))}
          </div>
        </div>
      );
      break;
    default:
      content = <span>Unknown Node</span>;
      colorClass = "bg-gray-500/10 border-gray-500/30 text-gray-400";
  }

  return (
    <div className="flex flex-col items-center">
      <div className={`z-10 ${pillClass} ${colorClass}`}>
        {content}
      </div>
      {children}
    </div>
  );
}
