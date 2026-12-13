import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { z } from "zod";

import { ColorSchema, VisibilitySchema } from "../api/dto";
import { builtInLevelCount } from "../constants/catalog";

// Only persisted records may contain the retired visibility value.
export function migrateVisibility(value: unknown) {
  return value === "model-2" ? "model-1" : value;
}

const SavedGameSchema = z.object({
  revision: z.number().int().nonnegative(),
  level: z.number().int().positive(),
  visibility: z.preprocess(migrateVisibility, VisibilitySchema),
  revealed: z.array(z.array(z.boolean())).default([]),
  tubes: z.array(z.array(ColorSchema)),
  selected: z.number().int().nonnegative().nullable(),
  outcome: z.enum(["win", "loss"]).nullable(),
  completed: z.array(z.number().int().positive()),
});
export type SavedGame = z.infer<typeof SavedGameSchema>;
let connection: DatabaseSync | undefined;

export function database(): DatabaseSync {
  if (connection) return connection;
  const path = resolve(process.env.COLOR_SORT_DATABASE_PATH || ".color-sort-data/game.sqlite");
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS color_sort_games (
      session TEXT NOT NULL, mode TEXT NOT NULL, state TEXT NOT NULL,
      PRIMARY KEY (session, mode)
    );
    CREATE TABLE IF NOT EXISTS color_sort_stages (
      id INTEGER PRIMARY KEY AUTOINCREMENT, layout TEXT NOT NULL, hidden INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS color_sort_stage_edits (
      level INTEGER PRIMARY KEY, revision INTEGER NOT NULL, draft TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS color_sort_admin_sessions (
      token TEXT PRIMARY KEY, expires INTEGER NOT NULL
    );
  `);
  migrateCatalog(db);
  connection = db;
  return db;
}

function migrateCatalog(db: DatabaseSync): void {
  const legacyCount = 30;
  const offset = builtInLevelCount - legacyCount;
  const levelNumber = (level: number) => level > legacyCount ? level + offset : level;
  db.exec("BEGIN IMMEDIATE");
  try {
    if (Number(db.prepare("PRAGMA user_version").get()?.user_version) === 0) {
      // Move previously authored levels above the new catalog without changing their order.
      db.prepare("UPDATE color_sort_stage_edits SET level = -level WHERE level > ?").run(legacyCount);
      db.prepare("UPDATE color_sort_stage_edits SET level = -level + ? WHERE level < 0").run(offset);
      const readLegacy = z.object({
        level: z.number(), completed: z.array(z.number()).default([]), hideLayers: z.boolean().optional(),
      }).passthrough();
      const save = db.prepare("UPDATE color_sort_games SET state = ? WHERE session = ? AND mode = 'water'");
      for (const row of db.prepare("SELECT session, state FROM color_sort_games WHERE mode = 'water'").all()) {
        const { level, completed, hideLayers, ...previous } = readLegacy.parse(JSON.parse(String(row.state)));
        const visibility = level <= legacyCount || !hideLayers ? "simple" : "model-1";
        save.run(JSON.stringify({ ...previous, level: levelNumber(level), completed: completed.map(levelNumber), visibility }), String(row.session));
      }
      db.exec("PRAGMA user_version = 1");
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function transaction<T>(operation: () => T): T {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = operation();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

// Keep the water key so existing sessions retain their progress.
export function readGame(session: string): SavedGame | undefined {
  const row = database().prepare("SELECT state FROM color_sort_games WHERE session = ? AND mode = 'water'").get(session);
  return typeof row?.state === "string" ? SavedGameSchema.parse(JSON.parse(row.state)) : undefined;
}

export function writeGame(session: string, game: SavedGame): void {
  database().prepare(`
    INSERT INTO color_sort_games(session, mode, state) VALUES (?, 'water', ?)
    ON CONFLICT(session, mode) DO UPDATE SET state = excluded.state
  `).run(session, JSON.stringify(game));
}
