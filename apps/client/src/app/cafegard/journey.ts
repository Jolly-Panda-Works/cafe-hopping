import { concealBoard } from "./visibility";
import { collection, decor, tables, type Decor, type Table } from "./catalog";
import type { Color } from "@/modules/home/mini-games/color-sort/api/dto";
import { newWaterBoard, waterLevels } from "@/modules/home/mini-games/color-sort/server/water-levels";

import { glassSets, type GlassSet } from "./glass-test";

export const stagesPerCity = 100;
const stops = [
  ["تهران", "Tehran", "tehran"],
  ["مشهد", "Mashhad", "mashhad"],
  ["رشت", "Rasht", "rasht"],
  ["اصفهان", "Isfahan", "isfahan"],
] as const;
export const cities = Array.from({length:10},(_,i)=>stops[i%stops.length]!);
export const totalStages = cities.length * stagesPerCity;
export const cityIndex = (level: number) => Math.min(cities.length - 1, Math.floor((level - 1) / stagesPerCity));
export const firstStage = (city: number) => city * stagesPerCity + 1;
export const unlockedStage = (progress: Progress) => {
  let level = 1;
  while (level < totalStages && progress.stars[level]) level++;
  return level;
};

const palette: Color[] = ["apple", "pear", "grapes", "lime", "orange", "blue"];

export function boardForStage(level: number) {
  const offset = level - 1;
  const stage = waterLevels[offset % waterLevels.length]!;
  const board = newWaterBoard(stage);
  // A consistent color permutation preserves every valid move on the authored board.
  const layout = offset >= waterLevels.length ? board.map(tube => tube.map(color => palette[(palette.indexOf(color) + 2) % palette.length]!)) : board;
  return stage.visibility === "simple" ? layout : concealBoard(layout);
}

export type Progress = {
  bundles:string[]; streak:number; hints:number; glasses:number; loginDay:string; loginIndex:number; dailyDay:string;
  trial:number; upgrades:Record<string,number>; claimedTips:number[];
  coins: number;
  adDay: string;
  adsClaimed: number;
  stars: Record<number, number>;
  muted: boolean;
  vibration: boolean;
  arrivedCity: number;
  finalSeen?: boolean;
  ownedDecor: Decor[];
  ownedTables: Table[];
  equippedDecor: Decor;
  equippedTable: Table;
  ownedGlassSets: GlassSet[];
  equippedGlassSet: GlassSet;
};

export const emptyProgress: Progress = {
  bundles:[],streak:0,hints:0,glasses:0,loginDay:"",loginIndex:0,dailyDay:"",trial:0,upgrades:{},claimedTips:[],
  coins: 150, adDay: "", adsClaimed: 0, stars: {}, muted: false,
  vibration: false, arrivedCity: 0, ownedGlassSets: ["classic"], equippedGlassSet: "classic",
  ownedDecor: ["fruit"], equippedDecor: "fruit", ownedTables: ["jade"], equippedTable: "jade",
};

export function readProgress(key: string): Progress {
  const defaultProgress = { ...emptyProgress };
  try {
    const saved: Partial<Progress> | null = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!saved) return defaultProgress;
    // Retain earned stars from older eight-city saves even when those stages are hidden.
    const stars: Record<number, number> = {};
    for (const [level, count] of Object.entries(saved.stars ?? {})) {
      const index = Number(level);
      if (Number.isInteger(index) && index >= 1 && index <= Math.max(totalStages, 800) && Number.isInteger(count) && count >= 1 && count <= 3) {
        stars[index] = count;
      }
    }
    const ownedGlassSets = glassSets.map(([set]) => set).filter(set =>
      set === "classic" || (Array.isArray(saved.ownedGlassSets) && saved.ownedGlassSets.includes(set)));
    const equippedGlassSet = saved.equippedGlassSet && ownedGlassSets.includes(saved.equippedGlassSet)
      ? saved.equippedGlassSet : "classic";
    const ownedDecor = collection(decor, saved.ownedDecor, stars);
    const ownedTables = collection(tables, saved.ownedTables, stars);
    const unlockedCity = cityIndex(unlockedStage({ ...emptyProgress, stars }));
    const savedCity = saved.arrivedCity;
    const arrivedCity = typeof savedCity === "number" && Number.isInteger(savedCity)
      ? Math.max(0, Math.min(savedCity, unlockedCity)) : unlockedCity;
    const counter = (v:unknown,max=9999)=>typeof v==="number" && Number.isSafeInteger(v) && v>=0 && v<=max ? v : 0;
    return {
      bundles:Array.isArray(saved.bundles)?saved.bundles.filter(x=>typeof x==="string"):[],
      streak:counter(saved.streak,4),hints:counter(saved.hints),glasses:counter(saved.glasses),
      loginDay:typeof saved.loginDay==="string"?saved.loginDay:"",loginIndex:counter(saved.loginIndex,7),
      dailyDay:typeof saved.dailyDay==="string"?saved.dailyDay:"",trial:counter(saved.trial,3),
      upgrades:Object.fromEntries(Object.entries(saved.upgrades??{}).map(([id,v])=>[id,counter(v,127)])),
      claimedTips:Array.isArray(saved.claimedTips)?saved.claimedTips.filter(n=>counter(n,totalStages)>0):[],
      coins: Number.isSafeInteger(saved.coins) && saved.coins! >= 0 ? saved.coins! : 0,
      adDay: typeof saved.adDay === "string" ? saved.adDay : "",
      adsClaimed: Number.isSafeInteger(saved.adsClaimed) ? Math.max(0, saved.adsClaimed!) : 0,
      stars,
      arrivedCity,
      finalSeen: !!stars[totalStages] && saved.finalSeen === true,
      ownedDecor, ownedTables,
      equippedDecor: saved.equippedDecor && ownedDecor.includes(saved.equippedDecor) ? saved.equippedDecor : "fruit",
      equippedTable: saved.equippedTable && ownedTables.includes(saved.equippedTable) ? saved.equippedTable : "jade",
      ownedGlassSets,
      equippedGlassSet,
      muted: typeof saved.muted === "boolean" ? saved.muted : defaultProgress.muted,
      vibration: saved.vibration === true,
    };
  } catch {
    return defaultProgress;
  }
}
