import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import type { VisualScene } from "@/types/visualmind";

const BinarySearchCanvas = dynamic(
  () =>
    import("@/components/visualizations/binary-search/binary-search-canvas").then(
      (m) => m.BinarySearchCanvas
    ),
  {
    loading: () => (
      <div className="h-72 animate-pulse rounded-2xl border border-stone-200 bg-white p-6" />
    ),
  }
);

const ConceptBlocksCanvas = dynamic(
  () =>
    import("@/components/visualizations/concept-blocks-canvas").then(
      (m) => m.ConceptBlocksCanvas
    ),
  {
    loading: () => (
      <div className="h-72 animate-pulse rounded-2xl border border-stone-200 bg-white p-6" />
    ),
  }
);

export type SceneRenderer = (scene: VisualScene) => ReactNode;

const RENDERER_REGISTRY: Record<string, SceneRenderer> = {
  "binary-search-array": (scene) => <BinarySearchCanvas scene={scene} />,
  "concept-blocks": (scene) => <ConceptBlocksCanvas scene={scene} />,
};

export function renderVisualScene(scene: VisualScene): ReactNode {
  if (!scene || !Array.isArray(scene.steps) || scene.steps.length === 0) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-600">
        No visual steps available for this scene.
      </div>
    );
  }
  const renderer = RENDERER_REGISTRY[scene.visualType];
  if (!renderer) {
    return <ConceptBlocksCanvas scene={scene} />;
  }
  return renderer(scene);
}
