import { redirect } from "next/navigation";

import { newWaterBoard, waterLevels } from "@/modules/home/mini-games/color-sort/server/water-levels";

import { CafeGard } from "./cafegard/cafe-gard";

export default async function Page({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const { level } = await searchParams;
  if (typeof level === "string" && level) redirect(`/color-sort?level=${encodeURIComponent(level)}`);
  return <CafeGard initialBoard={newWaterBoard(waterLevels[0]!)} />;
}
