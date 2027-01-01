import { getCollection, getEntry } from "astro:content";

/** The drawing of each research direction, by slug. */
export const SCENE_OF = {
  "cancer-cell-plasticity": "plasticity",
  "cancer-ecosystems": "ecosystem",
  "systemic-immunity": "circulation",
} as const;

export const sceneOf = (id: string) => SCENE_OF[id as keyof typeof SCENE_OF];

/** The research directions in weight order. */
export async function getDirections() {
  const entries = await getCollection("research");
  return entries.sort((a, b) => a.data.weight - b.data.weight);
}

/** Keeps "T-cell" and "single-cell" on one line: a word joiner after the hyphen. */
export const joinCell = (text: string) =>
  text.replace(/-(?=cell\b(?!-))/g, "-\u2060");

/** The research questions: the bulleted lines of the content file. */
export const questionsOf = (body = "") =>
  [...body.matchAll(/^- (.+)$/gm)].map((match) => joinCell(match[1]!));

/** The address for every enquiry: the group leader's. */
export const email = (await getEntry("people", "panagiotis-karras"))!.data
  .email!;
