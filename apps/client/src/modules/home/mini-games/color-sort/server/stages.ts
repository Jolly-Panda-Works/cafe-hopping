import type { Color, Stage, StageDraft } from "../api/dto";
import { StageSchema } from "../api/dto";
import { capacity } from "../constants/capacity";
import { builtInLevelCount } from "../constants/catalog";
import { isSortedTube, isWon, pourLiquid } from "../engine/puzzle";
import { database, migrateVisibility } from "./repository";
import { newWaterBoard, waterLevels } from "./water-levels";

const builtInStages = waterLevels.map((stage, index): Stage => ({
  level: index + 1, revision: 0, visibility: stage.visibility, tubes: newWaterBoard(stage),
}));

export function stages(): Stage[] {
  const db = database();
  const levels = new Map(builtInStages.map(stage => [stage.level, stage]));
  for (const row of db.prepare("SELECT id, layout, hidden FROM color_sort_stages").all()) {
    const level = builtInLevelCount + Number(row.id);
    levels.set(level, { level, revision: 0, tubes: newWaterBoard({ layout: String(row.layout) }), visibility: row.hidden === 1 ? "model-1" : "simple" });
  }
  for (const row of db.prepare("SELECT level, revision, draft FROM color_sort_stage_edits").all()) {
    const draft = JSON.parse(String(row.draft));
    const level = Number(row.level);
    const visibility = waterLevels[level - 1]?.visibility ?? migrateVisibility(draft.visibility) ?? (draft.hideLayers ? "model-1" : "simple");
    const stage = StageSchema.parse({ ...draft, level, revision: row.revision, visibility });
    levels.set(stage.level, stage);
  }
  return [...levels.values()].sort((a, b) => a.level - b.level);
}

export function storeStage(draft: StageDraft, level: number, revision: number): Stage {
  database().prepare(`
    INSERT INTO color_sort_stage_edits(level, revision, draft) VALUES (?, ?, ?)
    ON CONFLICT(level) DO UPDATE SET revision = excluded.revision, draft = excluded.draft
  `).run(level, revision, JSON.stringify(draft));
  return { ...draft, level, revision };
}

function solve(initial: Color[][]): "solved" | "unsolvable" | "limit" {
  const keyOf = (board: Color[][]) => board.map(tube => tube.join(",")).sort().join("|");
  const pending = [initial];
  const visited = new Set([keyOf(initial)]);
  while (pending.length) {
    const board = pending.pop()!;
    if (isWon(board)) return "solved";
    for (const [from, tube] of board.entries()) {
      if (!tube.length || isSortedTube(tube)) continue;
      const singleColor = tube.every(color => color === tube[0]);
      for (const [to, destination] of board.entries()) {
        // Moving a single-color tube into an empty tube only swaps their positions.
        if (singleColor && !destination.length) continue;
        const next = pourLiquid(board, from, to);
        if (next === board) continue;
        const key = keyOf(next);
        if (visited.has(key)) continue;
        if (visited.size >= 50_000) return "limit";
        visited.add(key);
        pending.push(next);
      }
    }
  }
  return "unsolvable";
}

export function stageProblem(draft: StageDraft): string | undefined {
  const counts = new Map<Color, number>();
  for (const color of draft.tubes.flat()) counts.set(color, (counts.get(color) ?? 0) + 1);
  if (counts.size < 2) return "حداقل دو رنگ برای ساخت مرحله لازم است.";
  if ([...counts.values()].some(count => count !== capacity)) return "از هر رنگِ استفاده‌شده باید دقیقاً چهار لایه وجود داشته باشد.";
  if (draft.tubes.length <= counts.size) return "برای جابه‌جایی شربت‌ها حداقل یک لیوان بیشتر از تعداد رنگ‌ها لازم است.";
  if (isWon(draft.tubes)) return "مرحله از ابتدا مرتب است. چیدمان رنگ‌ها را تغییر بده.";
  const result = solve(draft.tubes);
  if (result === "unsolvable") return "این مرحله قابل حل نیست. چند لایه را جابه‌جا کن یا یک لیوان خالی اضافه کن.";
  if (result === "limit") return "حل‌شدنی‌بودن این چیدمان تأیید نشد. چیدمان را تغییر بده یا فضای خالی بیشتری اضافه کن.";
}
