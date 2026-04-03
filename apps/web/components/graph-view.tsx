import { Card } from "@/components/ui/card";

interface GraphNode {
  id: string;
  label: string;
}

interface GraphEdge {
  id: string;
  source: string;
  target: string;
  mode?: string;
}

export function GraphView({ title, nodes, edges }: { title: string; nodes: GraphNode[]; edges: GraphEdge[] }) {
  const nodeWidth = 180;
  const nodeHeight = 64;

  return (
    <Card className="overflow-hidden p-0">
      <div className="border-b border-line px-6 py-4 text-sm font-medium text-ink">{title}</div>
      <div className="overflow-x-auto p-6">
        <svg width={Math.max(nodes.length * 220, 700)} height={260} className="min-w-full">
          {edges.map((edge) => {
            const sourceIndex = nodes.findIndex((node) => node.id === edge.source);
            const targetIndex = nodes.findIndex((node) => node.id === edge.target);
            const x1 = sourceIndex * 220 + nodeWidth;
            const x2 = targetIndex * 220;
            const y = 110;

            return (
              <g key={edge.id}>
                <path d={`M ${x1} ${y} C ${x1 + 40} ${y}, ${x2 - 40} ${y}, ${x2} ${y}`} fill="none" stroke="#cf5c36" strokeWidth={2} />
                <text x={(x1 + x2) / 2} y={95} textAnchor="middle" className="fill-[#7a7063] text-[11px] uppercase tracking-[0.16em]">
                  {edge.mode ?? "flow"}
                </text>
              </g>
            );
          })}
          {nodes.map((node, index) => {
            const x = index * 220;
            const y = 78;
            return (
              <g key={node.id}>
                <rect x={x} y={y} rx={24} ry={24} width={nodeWidth} height={nodeHeight} fill="#fffaf2" stroke="#d7c8b6" strokeWidth={2} />
                <text x={x + 18} y={y + 28} className="fill-[#7a7063] text-[10px] uppercase tracking-[0.3em]">
                  {node.id}
                </text>
                <text x={x + 18} y={y + 48} className="fill-[#1f1d1a] text-sm font-semibold">
                  {node.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </Card>
  );
}

