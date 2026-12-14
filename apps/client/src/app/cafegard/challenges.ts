import { initial, type Board, type Mode } from "../../lab/rules";
import type { Color } from "@/modules/home/mini-games/color-sort/api/dto";
import { withHiddenPrefix } from "./visibility";
import stages from "./stages.json";

export const colors: Record<string, Color> = { R:"apple", G:"lime", B:"blue", Y:"pear", P:"grapes", O:"orange", C:"cyan", K:"pink" };
export function challengeFor(level: number): Board {
  const stage = stages[level-1]!;
  const mode = stage.mode as Mode;
  const cups = stage.raw.split(" ").map(s=>mode==="hidden" ? s.slice(0,3).toLowerCase()+s[3] : s);
  return { ...initial(mode), cups:[...cups,"",""], target:cups.length, order:stage.order,
    timed:stage.timed, par:stage.path.length/2 };
}
export function challengeTubes(board: Board) {
  return board.cups.map(cup => withHiddenPrefix(Array.from(cup,c=>colors[c.toUpperCase()]!),cup.match(/^[a-z]+/)?.[0].length ?? 0));
}
