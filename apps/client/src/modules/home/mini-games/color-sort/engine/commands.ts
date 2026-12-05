import type { GameAction, GameReply } from "../api/dto";
import { playColorSort } from "../api/service";

export async function sendCommand(action: GameAction, signal: AbortSignal, status: HTMLElement): Promise<GameReply | undefined> {
  try {
    const reply = await playColorSort(action, signal);
    return signal.aborted ? undefined : reply;
  } catch {
    if (!signal.aborted) status.textContent = "ارتباط با بازی برقرار نشد. دوباره تلاش کن.";
  }
}
