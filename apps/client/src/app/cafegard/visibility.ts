import type { Color, DisplayColor } from "@/modules/home/mini-games/color-sort/api/dto";
import { isSortedTube, pourLiquid } from "@/modules/home/mini-games/color-sort/engine/puzzle";

// Each immutable tube snapshot has a hidden prefix. Queued animations retain
// their own snapshot, even after the next logical move has already revealed more.
const hidden = new WeakMap<Color[], number>();

export function withHiddenPrefix(tube:Color[],count:number) {
  if (count>0) hidden.set(tube,count);
  return tube;
}

export function concealBoard(board: Color[][]) {
  for (const tube of board) {
    if (tube.length > 1) hidden.set(tube, tube.length - 1);
  }
  return board;
}

export function visibleColor(tube: Color[], index: number): DisplayColor {
  return index < (hidden.get(tube) ?? 0) ? "hidden" : tube[index]!;
}

export function completedGlass(tube: Color[]) {
  return !hidden.has(tube) && isSortedTube(tube);
}

export function pourVisible(board: Color[][], from: number, to: number) {
  const concealed = hidden.get(board[from]!) ?? 0;
  const next = pourLiquid(board, from, to, layer => layer >= concealed);
  if (next === board) return board;

  const remaining = Math.min(concealed, next[from]!.length - 1);
  if (remaining > 0) hidden.set(next[from]!, remaining);
  const targetHidden = hidden.get(board[to]!);
  if (targetHidden) hidden.set(next[to]!, targetHidden);
  return next;
}
