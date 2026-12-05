"use client";

import { useState } from "react";
import { Layers } from "lucide-react";
import type { VisualizationPayload } from "@/lib/tutor-schema";
import { ArrayVisualizer } from "./array-visualizer";
import { FlowchartVisualizer } from "./flowchart-visualizer";

interface VisualizationRendererProps {
  visualization: VisualizationPayload;
  autoPlay?: boolean;
}

export function VisualizationRenderer({
  visualization,
  autoPlay = false,
}: VisualizationRendererProps) {
  const hasArray =
    Boolean(visualization.arraySteps && visualization.arraySteps.length > 0);
  const hasFlowchart = Boolean(
    visualization.flowchart && visualization.flowchart.nodes.length > 0
  );

  const [tab, setTab] = useState<"array" | "flowchart">(
    hasArray ? "array" : "flowchart"
  );

  if (!hasArray && !hasFlowchart) return null;

  return (
    <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/30 p-3 dark:border-indigo-500/30 dark:bg-indigo-950/30">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-950 dark:text-indigo-200">
          <Layers className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>{visualization.title}</span>
        </div>

        {hasArray && hasFlowchart && (
          <div className="inline-flex rounded-lg border border-stone-200 bg-white p-0.5 text-[11px] font-medium dark:border-stone-700 dark:bg-stone-900">
            <button
              type="button"
              onClick={() => setTab("array")}
              className={`rounded-md px-2.5 py-1 transition-colors ${
                tab === "array"
                  ? "bg-indigo-600 text-white"
                  : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
              }`}
            >
              Block Animation
            </button>
            <button
              type="button"
              onClick={() => setTab("flowchart")}
              className={`rounded-md px-2.5 py-1 transition-colors ${
                tab === "flowchart"
                  ? "bg-indigo-600 text-white"
                  : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
              }`}
            >
              Flowchart
            </button>
          </div>
        )}
      </div>

      {tab === "array" && hasArray && visualization.arraySteps && (
        <ArrayVisualizer steps={visualization.arraySteps} autoPlay={autoPlay} />
      )}

      {tab === "flowchart" && hasFlowchart && visualization.flowchart && (
        <FlowchartVisualizer
          nodes={visualization.flowchart.nodes}
          edges={visualization.flowchart.edges}
        />
      )}
    </div>
  );
}
