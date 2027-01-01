import { getCollection } from "astro:content";

import type { SceneName } from "./ascii/scene.ts";

/** The drawing of each research direction, by slug. */
export const SCENE_OF: Record<string, SceneName> = {
  "cancer-cell-plasticity": "plasticity",
  "cancer-ecosystems": "ecosystem",
  "systemic-immunity": "immunity",
};

/** The research directions in weight order. */
export async function getDirections() {
  const entries = await getCollection("research");
  return entries.sort((a, b) => a.data.weight - b.data.weight);
}
