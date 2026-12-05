import { createHttpClient } from "@/shared/api/http-client";

import { GameReplySchema, StageSchema, type GameAction, type Stage, type StageDraft } from "./dto";
import { colorSortApiRoutes } from "./routes";
import { z } from "zod";

const http = createHttpClient({ baseURL: "/" });

export async function playColorSort(action: GameAction, signal: AbortSignal) {
  const { data } = await http.post<unknown>(colorSortApiRoutes.game, action, { signal });
  return GameReplySchema.parse(data);
}

export class StageAdminError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

async function adminRequest<T>(url: string, schema: z.ZodType<T>, method = "GET", data?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await http.request<unknown>({ url, method, data, signal, validateStatus: () => true });
  if (response.status < 200 || response.status >= 300) {
    const details = z.object({ error: z.string() }).safeParse(response.data);
    throw new StageAdminError(response.status, details.data?.error ?? "ارتباط با مدیریت مراحل برقرار نشد.");
  }
  return schema.parse(response.data);
}

const SuccessSchema = z.object({ ok: z.literal(true) });

export function loginStageAdmin(key: string) {
  return adminRequest(colorSortApiRoutes.adminSession, SuccessSchema, "POST", { key });
}

export function logoutStageAdmin() {
  return adminRequest(colorSortApiRoutes.adminSession, SuccessSchema, "DELETE");
}

export function listColorSortStages(signal?: AbortSignal) {
  return adminRequest(colorSortApiRoutes.stages, z.array(StageSchema), "GET", undefined, signal);
}

export function saveColorSortStage(draft: StageDraft, existing?: Stage) {
  return adminRequest(colorSortApiRoutes.stages, StageSchema, existing ? "PATCH" : "POST", {
    ...draft,
    ...(existing && { level: existing.level, revision: existing.revision }),
  });
}
