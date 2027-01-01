import { circulation } from "./circulation.ts";
import { colony } from "./colony.ts";
import type { Scene } from "./common.ts";
import { ecosystem } from "./ecosystem.ts";
import { institute } from "./institute.ts";
import { plasticity } from "./plasticity.ts";
import { tumour } from "./tumour.ts";

export type { Scene, View } from "./common.ts";

export const SCENES: Record<
  | "tumour"
  | "plasticity"
  | "ecosystem"
  | "circulation"
  | "colony"
  | "institute",
  () => Scene
> = {
  tumour,
  plasticity,
  ecosystem,
  circulation,
  colony,
  institute,
};
