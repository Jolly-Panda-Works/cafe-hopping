import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { GameActionSchema, StageDraftSchema } from "../api/dto";
import { z } from "zod";

import { adminAuthorized, forbidden, noCache } from "./admin-session";
import { applyGameAction } from "./game";
import { transaction } from "./repository";
import { stageProblem, stages, storeStage } from "./stages";
import { builtInLevelCount } from "../constants/catalog";

const sessionCookie = "parties-color-sort";
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export async function postColorSort(request: NextRequest): Promise<NextResponse> {
  const parsed = GameActionSchema.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success) return NextResponse.json({ error: "درخواست بازی معتبر نیست." }, { status: 400 });
  const cookie = request.cookies.get(sessionCookie)?.value;
  const session = cookie && uuid.test(cookie) ? cookie : randomUUID();
  const response = NextResponse.json(applyGameAction(session, parsed.data), { headers: noCache });
  if (session !== cookie) {
    response.cookies.set(sessionCookie, session, {
      sameSite: "lax", httpOnly: true, secure: request.nextUrl.protocol === "https:",
      path: "/api/home/mini-games/color-sort", maxAge: 60 * 60 * 24 * 365,
    });
  }
  return response;
}

export function getColorSortStages(request: NextRequest): NextResponse {
  if (!adminAuthorized(request)) return forbidden();
  return NextResponse.json(stages(), { headers: noCache });
}

const EditSchema = StageDraftSchema.extend({
  level: z.number().int().positive(),
  revision: z.number().int().nonnegative(),
});

function errorResponse(error: string, status: number): NextResponse {
  return NextResponse.json({ error }, { status, headers: noCache });
}

async function saveStage(request: NextRequest, edit: boolean): Promise<NextResponse> {
  if (!adminAuthorized(request)) return forbidden();
  const body: unknown = await request.json().catch(() => undefined);
  const draft = StageDraftSchema.safeParse(body);
  const revision = edit ? EditSchema.safeParse(body).data : undefined;
  if (!draft.success || (edit && !revision)) {
    return errorResponse("مرحله باید ۳ تا ۱۰ لیوان داشته باشد و هر لیوان حداکثر چهار لایه بگیرد.", 400);
  }
  const problem = stageProblem(draft.data);
  if (problem) return errorResponse(problem, 422);

  return transaction(() => {
    const all = stages();
    const current = revision && all.find(stage => stage.level === revision.level);
    if (revision && !current) return errorResponse("این مرحله پیدا نشد.", 404);
    if (revision && current?.revision !== revision.revision) {
      return errorResponse("این مرحله در جای دیگری تغییر کرده. فهرست را تازه‌سازی کن و دوباره ویرایش کن.", 409);
    }
    if (current && current.level <= builtInLevelCount && current.visibility !== draft.data.visibility) {
      return errorResponse("مدل مراحل اصلی بر اساس شمارهٔ مرحله ثابت است.", 422);
    }
    const level = current?.level ?? ((all.at(-1)?.level ?? 0) + 1);
    const saved = storeStage(draft.data, level, (current?.revision ?? 0) + 1);
    return NextResponse.json(saved, { status: edit ? 200 : 201, headers: noCache });
  });
}

export function postColorSortStage(request: NextRequest): Promise<NextResponse> {
  return saveStage(request, false);
}

export function patchColorSortStage(request: NextRequest): Promise<NextResponse> {
  return saveStage(request, true);
}
