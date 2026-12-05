import type { ReactNode } from "react";
import type { VisualScene } from "@/types/visualmind";
import { BinarySearchCanvas } from "@/components/visualizations/binary-search/binary-search-canvas";
import { ConceptBlocksCanvas } from "@/components/visualizations/concept-blocks-canvas";

export type SceneRenderer = (scene: VisualScene) => ReactNode;

const RENDERER_REGISTRY: Record<string, SceneRenderer> = {
  "binary-search-array": (scene) => <BinarySearchCanvas scene={scene} />,
  "concept-blocks": (scene) => <ConceptBlocksCanvas scene={scene} />,
};

export function renderVisualScene(scene: VisualScene): ReactNode {
  const renderer = RENDERER_REGISTRY[scene.visualType];
  if (!renderer) {
    return <ConceptBlocksCanvas scene={scene} />;
  }
  return renderer(scene);
}
