import type { GameAction, GameReply, GameView } from "../api/dto";
import { capacity } from "../constants/capacity";
import { hasMoves, isSortedTube, pourAmount, pourLiquid } from "../engine/puzzle";
import { readGame, transaction, writeGame, type SavedGame } from "./repository";
import { stages } from "./stages";

function isRevealed(game: SavedGame, glass: number, layer: number): boolean {
  return layer === game.tubes[glass]!.length - 1 || Boolean(game.revealed[glass]?.[layer]);
}

function isServed(game: SavedGame, glass: number): boolean {
  const tube = game.tubes[glass]!;
  return isSortedTube(tube) &&
    (game.visibility !== "model-1" || tube.every((_, layer) => isRevealed(game, glass, layer)));
}

function snapshot(game: SavedGame, levelCount: number): GameView {
  return {
    revision: game.revision,
    level: game.level,
    levelCount,
    visibility: game.visibility,
    selected: game.selected,
    outcome: game.outcome,
    served: game.tubes.flatMap((_, index) => isServed(game, index) ? [index] : []),
    tubes: game.tubes.map((tube, glass) => game.visibility !== "simple" && game.outcome !== "win"
      ? tube.map((color, index) => index === tube.length - 1 ||
          (game.visibility === "model-1" && isRevealed(game, glass, index)) ? color : "hidden")
      : tube),
  };
}

export function applyGameAction(session: string, action: GameAction): GameReply {
  return transaction(() => {
    const levels = stages();
    const current = readGame(session);
    const reply = (game: SavedGame): GameReply => ({ game: snapshot(game, levels.length) });
    const commit = (game: SavedGame): GameReply => {
      game.revision = (current?.revision ?? 0) + 1;
      writeGame(session, game);
      return reply(game);
    };
    const reset = (level: number): GameReply => {
      const stage = levels.find(item => item.level === level) ?? levels[0]!;
      return commit({
        revision: 0, level: stage.level, visibility: stage.visibility,
        revealed: [],
        tubes: stage.tubes, selected: null, outcome: null,
        completed: current?.completed ?? [],
      });
    };
    if (action.type === "start") {
      const requested = levels.find(stage => stage.level === action.level)?.level;
      if (current && (!requested || current.level === requested)) return reply(current);
      return reset(requested ?? 1);
    }
    if (!current) return { ...reset(1), reason: "stale" };
    if (action.revision !== current.revision) return { ...reply(current), reason: "stale" };
    if (action.type === "restart") return reset(current.level);
    if (action.type === "advance") {
      const next = levels.find(stage => stage.level > current.level);
      return current.outcome === "win" && next ? reset(next.level) : { ...reply(current), reason: "unavailable" };
    }
    const to = action.index;
    const destination = current.tubes[to];
    if (!destination || current.outcome || isServed(current, to)) {
      return { ...reply(current), reason: "unavailable" };
    }
    const from = current.selected;
    if (from === to) return commit({ ...current, selected: null });
    if (from === null) {
      return destination.length ? commit({ ...current, selected: to }) : { ...reply(current), reason: "empty" };
    }
    // Unknown layers stop the pour even when their actual color matches the top.
    const canPourLayer = current.visibility === "model-1" ? (layer: number) => isRevealed(current, from, layer) : undefined;
    const amount = pourAmount(current.tubes, from, to, canPourLayer);
    const color = current.tubes[from]?.at(-1);
    if (!amount || !color) return { ...reply(current), reason: destination.length === capacity ? "full" : "mismatch" };
    const tubes = pourLiquid(current.tubes, from, to, canPourLayer);
    const revealed = current.visibility === "model-1" ? tubes.map((tube, glass) => {
      const oldTop = current.tubes[glass]!.length - 1;
      return tube.map((_, layer) => layer === tube.length - 1 ||
        (glass === to && layer >= oldTop) || Boolean(current.revealed[glass]?.[layer]));
    }) : [];
    const next = { ...current, tubes, revealed, selected: null };
    const served = tubes.map((_, glass) => isServed(next, glass));
    const won = tubes.every((tube, glass) => !tube.length || served[glass]);
    const available = tubes.map((tube, glass) => served[glass] ? null : tube);
    const outcome = won ? "win" : hasMoves(available) ? null : "loss";
    const completed = won && !current.completed.includes(current.level) ? [...current.completed, current.level] : current.completed;
    return {
      ...commit({ ...next, outcome, completed }),
      move: { from, to, amount, color, filled: served[to] ?? false },
    };
  });
}
