import { getCollection, getEntry, type CollectionEntry } from "astro:content";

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

/** Keeps "T-cell", "single-cell" and "T cell" on one line. */
export const joinCell = (text: string) =>
  text
    .replace(/-(?=cell\b(?!-))/g, "-\u2060")
    .replace(/\bT (?=cells?\b)/g, "T\u00a0");

/** The research questions: the bulleted lines of the content file. */
export const questionsOf = (body = "") =>
  [...body.matchAll(/^- (.+)$/gm)].map((match) => joinCell(match[1]!));

/** The address for every enquiry: the group leader's. */
export const email = (await getEntry("people", "panagiotis-karras"))!.data
  .email!;

// the first three, then any other position (""), then technical staff
export const POSITIONS = [
  "Principal Investigator",
  "Postdoctoral researcher",
  "PhD student",
  "",
  "Technical staff",
];
const rank = (position: string) =>
  POSITIONS.includes(position)
    ? POSITIONS.indexOf(position)
    : POSITIONS.indexOf("");

/** People in the order every list shows them: position, then name. */
export const byPosition = (
  { data: a }: CollectionEntry<"people">,
  { data: b }: CollectionEntry<"people">,
) => rank(a.position) - rank(b.position) || a.name.localeCompare(b.name);
