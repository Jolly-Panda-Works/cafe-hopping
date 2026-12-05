import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { database } from "./repository";

const cookie = "parties-color-sort-admin";
const cookiePath = "/api/home/mini-games/color-sort";
const maxAge = 8 * 60 * 60;
export const noCache = { "Cache-Control": "no-store" };
const credentials = z.object({ key: z.string().max(512) });

function digest(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function adminAuthorized(request: NextRequest): boolean {
  const token = request.cookies.get(cookie)?.value;
  const key = process.env.COLOR_SORT_ADMIN_KEY;
  if (!key || key.length < 24 || !token || !/^[a-f0-9]{64}$/.test(token)) return false;
  const row = database().prepare("SELECT 1 FROM color_sort_admin_sessions WHERE token = ? AND expires > ?").get(digest(key + token), Date.now());
  return Boolean(row);
}

export function forbidden(): NextResponse {
  return NextResponse.json({ error: "برای مدیریت مراحل وارد شو." }, { status: 403, headers: noCache });
}

export async function loginColorSortAdmin(request: NextRequest): Promise<NextResponse> {
  const parsed = credentials.safeParse(await request.json().catch(() => undefined));
  const key = process.env.COLOR_SORT_ADMIN_KEY;
  if (!parsed.success || !key || key.length < 24 || !timingSafeEqual(Buffer.from(digest(key)), Buffer.from(digest(parsed.data.key)))) {
    return NextResponse.json({ error: "کلید مدیریت معتبر نیست." }, { status: 403, headers: noCache });
  }
  const token = randomBytes(32).toString("hex");
  const now = Date.now();
  const db = database();
  db.prepare("DELETE FROM color_sort_admin_sessions WHERE expires <= ?").run(now);
  db.prepare("INSERT INTO color_sort_admin_sessions(token, expires) VALUES (?, ?)").run(digest(key + token), now + maxAge * 1000);
  const response = NextResponse.json({ ok: true }, { headers: noCache });
  response.cookies.set(cookie, token, { httpOnly: true, sameSite: "strict", secure: request.nextUrl.protocol === "https:", path: cookiePath, maxAge });
  return response;
}

export function logoutColorSortAdmin(request: NextRequest): NextResponse {
  const token = request.cookies.get(cookie)?.value;
  const key = process.env.COLOR_SORT_ADMIN_KEY;
  if (token && key) database().prepare("DELETE FROM color_sort_admin_sessions WHERE token = ?").run(digest(key + token));
  const response = NextResponse.json({ ok: true }, { headers: noCache });
  response.cookies.set(cookie, "", { httpOnly: true, sameSite: "strict", secure: request.nextUrl.protocol === "https:", path: cookiePath, maxAge: 0 });
  return response;
}
