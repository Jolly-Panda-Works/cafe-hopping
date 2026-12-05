import type { Color } from "../api/dto";
import { capacity } from "../constants/capacity";

export function canMove(tubes: readonly (readonly Color[] | null)[], source: number, destination: number): boolean {
  const from = tubes[source];
  const to = tubes[destination];

  return source !== destination && !!from?.length &&
    !!to && to.length < capacity &&
    (to.length === 0 || from.at(-1) === to.at(-1));
}

export function pourAmount(
  tubes: Color[][], source: number, destination: number, canPourLayer?: (layer: number) => boolean,
): number {
  if (!canMove(tubes, source, destination)) return 0;

  const from = tubes[source]!;
  const top = from.at(-1);
  let amount = 1;
  while (from.at(-1 - amount) === top && (!canPourLayer || canPourLayer(from.length - 1 - amount))) amount++;
  return Math.min(amount, capacity - tubes[destination]!.length);
}

export function pourLiquid(
  tubes: Color[][], source: number, destination: number, canPourLayer?: (layer: number) => boolean,
): Color[][] {
  const amount = pourAmount(tubes, source, destination, canPourLayer);
  if (!amount) return tubes;

  const next = [...tubes];
  next[source] = tubes[source]!.slice(0, -amount);
  next[destination] = [...tubes[destination]!, ...tubes[source]!.slice(-amount)];
  return next;
}

export function isSortedTube(tube: readonly Color[]): boolean {
  return tube.length === capacity && tube.every(color => color === tube[0]);
}

export function isWon(tubes: readonly (readonly Color[])[]): boolean {
  return tubes.every(tube => tube.length === 0 || isSortedTube(tube));
}

export function hasMoves(tubes: readonly (readonly Color[] | null)[]): boolean {
  return tubes.some((_, source) =>
    tubes.some((_, destination) => canMove(tubes, source, destination)));
}
