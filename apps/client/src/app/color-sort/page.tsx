import type { Metadata } from "next";

import { ColorSortScreen, colorSortModule } from "@/modules/home/mini-games/color-sort";

export const metadata: Metadata = { title: colorSortModule.title };

export default async function Page({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const { level } = await searchParams;
  const parsedLevel = Number(level);
  return <ColorSortScreen level={Number.isSafeInteger(parsedLevel) && parsedLevel > 0 ? parsedLevel : undefined} />;
}
