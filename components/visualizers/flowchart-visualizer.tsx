"use client";

import { useState } from "react";
import { ArrowDown, GitBranch } from "lucide-react";
import type { FlowchartEdge, FlowchartNode } from "@/lib/tutor-schema";

interface FlowchartVisualizerProps {
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
}

function getNodeStyle(node: FlowchartNode, isSelected: boolean): string {
  if (isSelected || node.active) {
    return "border-indigo-600 bg-indigo-50 text-indigo-950 ring-2 ring-indigo-200 shadow-xs dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-100 dark:ring-indigo-500/30";
  }
  switch (node.kind) {
    case "start":
      return "border-stone-300 bg-stone-100 text-stone-900 rounded-full dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100";
    case "decision":
      return "border-amber-300 bg-amber-50/70 text-amber-950 dark:border-amber-600/50 dark:bg-amber-950/40 dark:text-amber-200";
    case "end":
      return "border-emerald-300 bg-emerald-50/80 text-emerald-950 rounded-full dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-200";
    default:
      return "border-stone-200 bg-white text-stone-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200";
  }
}

export function FlowchartVisualizer({
  nodes,
  edges,
}: FlowchartVisualizerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    nodes.find((n) => n.active)?.id ?? nodes[0]?.id ?? null
  );

  if (nodes.length === 0) return null;

  return (
    <div className="rounded-xl border border-stone-200 bg-stone-50/60 p-4 dark:border-stone-800 dark:bg-stone-950/60">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300">
          <GitBranch className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>Concept Flowchart</span>
        </div>
        <span className="text-[11px] text-stone-400 dark:text-stone-500">
          Click any node to inspect connections
        </span>
      </div>

      <div className="flex flex-col items-center gap-1.5">
        {nodes.map((node, idx) => {
          const isSelected = selectedId === node.id;
          const outgoing = edges.filter((e) => e.from === node.id);
          const nextNode = nodes[idx + 1];
          const directEdge = nextNode
            ? outgoing.find((e) => e.to === nextNode.id)
            : undefined;
          const branchEdges = outgoing.filter(
            (e) => !nextNode || e.to !== nextNode.id
          );

          return (
            <div key={node.id} className="flex w-full flex-col items-center">
              <button
                type="button"
                onClick={() => setSelectedId(node.id)}
                className={`w-full max-w-sm rounded-xl border px-3.5 py-2.5 text-center text-xs font-medium transition-all duration-300 hover:border-indigo-400 ${getNodeStyle(
                  node,
                  isSelected
                )}`}
              >
                <div className="flex items-center justify-center gap-2">
                  {node.kind === "decision" && (
                    <span className="rounded bg-amber-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                      ?
                    </span>
                  )}
                  <span>{node.label}</span>
                </div>
              </button>

              {branchEdges.length > 0 && (
                <div className="mt-1 flex flex-wrap justify-center gap-1.5">
                  {branchEdges.map((edge, eIdx) => {
                    const targetNode = nodes.find((n) => n.id === edge.to);
                    return (
                      <span
                        key={eIdx}
                        className="rounded-md border border-stone-200 bg-white px-2 py-0.5 text-[10px] text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
                      >
                        {edge.label ? `${edge.label} → ` : "→ "}
                        {targetNode?.label ?? edge.to}
                      </span>
                    );
                  })}
                </div>
              )}

              {idx < nodes.length - 1 && (
                <div className="my-1 flex items-center gap-1 text-stone-400 dark:text-stone-500">
                  <ArrowDown className="h-3.5 w-3.5" />
                  {directEdge?.label && (
                    <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-stone-600 border border-stone-200 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                      {directEdge.label}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
