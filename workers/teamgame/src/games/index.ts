import { scales, mirror, rail } from "./pilot";
import type { Rules } from "./rules";
import { teamRules } from "./team";
import { puzzleRules } from "./puzzles";
import { partnerRules } from "./partner";

export const rules: Record<number, Rules> = {
  2: scales,
  8: mirror,
  18: rail,
  ...teamRules,
  ...puzzleRules,
  ...partnerRules,
};
