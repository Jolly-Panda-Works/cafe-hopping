import { initial, type Board } from "../../lab/rules";
import type { Color } from "@/modules/home/mini-games/color-sort/api/dto";

// Reserve regular slots in the existing journey without renumbering saves.
const rotation = [ "fixed", "ring", "gold", "cloth", "ice", "key", "order", "lid", "rush" ] as const;
export type Challenge = Board & { mode: typeof rotation[number] };
const colors: Record<string, Color> = { R:"apple", G:"lime", B:"blue", Y:"pear" };
export function challengeFor(level: number): Challenge | undefined {
  if (level < 5 || (level - 5) % 4) return;
  const slot = (level - 5) / 4;
  const mode = rotation[slot % rotation.length]!;
  const board = initial(mode);
  // Keep the key and lock positions, blue target and red order invariant.
  const cycle = Math.floor(slot / rotation.length);
  const palette = mode === "order" ? "BGY" : mode === "key" || mode === "ring" ? "RGY" : "RGBY";
  board.cups = board.cups.map(cup => cup.replace(/[RGBY]/g, c =>
    palette.includes(c) ? palette[(palette.indexOf(c)+cycle)%palette.length]! : c));
  return { ...board, mode };
}
export function challengeTubes(board: Board) {
  return board.cups.map(cup => Array.from(cup, c => colors[c]!));
}
