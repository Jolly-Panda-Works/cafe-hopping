import { challengeFor, challengeTubes } from "./challenges";
import { collection, decor, tables, type Decor, type Table } from "./catalog";

import { glassSets, type GlassSet } from "./glass-test";

export const stagesPerCity = 60;
export const cities = [
  ["تهران", "Tehran", "tehran"],
  ["مشهد", "Mashhad", "mashhad"],
  ["رشت", "Rasht", "rasht"],
  ["اصفهان", "Isfahan", "isfahan"],
  ["شیراز", "Shiraz", "shiraz"],
  ["یزد", "Yazd", "yazd"],
  ["تبریز", "Tabriz", "tabriz"],
  ["کرمان", "Kerman", "kerman"],
  ["کاشان", "Kashan", "kashan"],
  ["همدان", "Hamadan", "hamadan"],
  ["قزوین", "Qazvin", "qazvin"],
  ["اردبیل", "Ardabil", "ardabil"],
  ["کرمانشاه", "Kermanshah", "kermanshah"],
  ["سنندج", "Sanandaj", "sanandaj"],
  ["اهواز", "Ahvaz", "ahvaz"],
  ["بوشهر", "Bushehr", "bushehr"],
  ["بندرعباس", "Bandar Abbas", "bandar-abbas"],
  ["کیش", "Kish", "kish"],
  ["ساری", "Sari", "sari"],
  ["گرگان", "Gorgan", "gorgan"],
] as const;
export const totalStages = cities.length * stagesPerCity;
export const cityIndex = (level: number) => Math.min(cities.length - 1, Math.floor((level - 1) / stagesPerCity));
export const firstStage = (city: number) => city * stagesPerCity + 1;
export const unlockedStage = (progress: Progress) => {
  let level = 1;
  while (level < totalStages && progress.stars[level]) level++;
  return level;
};

export function boardForStage(level:number) {
  return challengeTubes(challengeFor(level));
}

export type Progress = {
  bundles:string[]; streak:number; hints:number; glasses:number; loginDay:string; loginIndex:number; dailyDay:string;
  trial:number; upgrades:Record<string,number>; equippedRoom:Record<string,number>; claimedTips:number[];
  coins: number;
  bazaarTokens: string[];
  adDay: string;
  adsClaimed: number;
  stars: Record<number, number>;
  muted: boolean;
  vibration: boolean;
  citySpan: number;
  arrivedCity: number;
  finalSeen?: boolean;
  cafeLesson?: number;
  guidedStage?: number;
  freeDecorUsed?: boolean;
  espressoGift?: boolean;
  ownedDecor: Decor[];
  ownedTables: Table[];
  equippedDecor: Decor;
  equippedTable: Table;
  ownedGlassSets: GlassSet[];
  equippedGlassSet: GlassSet;
};

export const emptyProgress: Progress = {
  bundles:[],streak:0,hints:0,glasses:0,loginDay:"",loginIndex:0,dailyDay:"",trial:0,upgrades:{},equippedRoom:{},claimedTips:[],
  bazaarTokens: [], coins: 150, adDay: "", adsClaimed: 0, stars: {}, muted: false,
  vibration: false, citySpan: stagesPerCity, arrivedCity: 0, ownedGlassSets: ["classic"], equippedGlassSet: "classic",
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
    const savedCity = saved.citySpan === stagesPerCity ? saved.arrivedCity : unlockedCity;
    const arrivedCity = typeof savedCity === "number" && Number.isInteger(savedCity)
      ? Math.max(0, Math.min(savedCity, unlockedCity)) : unlockedCity;
    const counter = (v:unknown,max=9999)=>typeof v==="number" && Number.isSafeInteger(v) && v>=0 && v<=max ? v : 0;
    return {
      bundles:Array.isArray(saved.bundles)?saved.bundles.filter(x=>typeof x==="string"):[],
      streak:counter(saved.streak,4),hints:counter(saved.hints),glasses:counter(saved.glasses),
      loginDay:typeof saved.loginDay==="string"?saved.loginDay:"",loginIndex:counter(saved.loginIndex,7),
      dailyDay:typeof saved.dailyDay==="string"?saved.dailyDay:"",trial:counter(saved.trial,3),
      equippedRoom:Object.fromEntries(Object.entries(saved.equippedRoom??{}).map(([id,v])=>[id,counter(v,0x1fffffff)])),
      upgrades:Object.fromEntries(Object.entries(saved.upgrades??{}).map(([id,v])=>[id,counter(v,262143)])),
      claimedTips:Array.isArray(saved.claimedTips)?saved.claimedTips.filter(n=>counter(n,totalStages)>0):[],
      bazaarTokens: Array.isArray(saved.bazaarTokens) ? saved.bazaarTokens.filter(t => typeof t === "string") : [],
      coins: Number.isSafeInteger(saved.coins) && saved.coins! >= 0 ? saved.coins! : 0,
      adDay: typeof saved.adDay === "string" ? saved.adDay : "",
      adsClaimed: Number.isSafeInteger(saved.adsClaimed) ? Math.max(0, saved.adsClaimed!) : 0,
      stars,
      citySpan: stagesPerCity, arrivedCity,
      guidedStage: counter(saved.guidedStage ?? (stars[12] ? 12 : saved.cafeLesson ? 1 : 0),12),
      freeDecorUsed: saved.freeDecorUsed===true,
      espressoGift: saved.espressoGift===true,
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
