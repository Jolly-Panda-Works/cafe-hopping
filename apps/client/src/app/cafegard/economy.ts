import { collection, decor, tables, type Cosmetic } from "./catalog";
import type { GlassSet } from "./glass-test";
import { stagesPerCity, type Progress } from "./journey";
import stages from "./stages.json";

export const glassPrices: Record<GlassSet,number> = {
  classic: 0, tea: 500, cut: 900, flute: 450, octagon: 600, mosaic: 1200,
  rose: 850, double: 800, vintage: 3000, hammered: 1500,
};
export const packs = [500, 1200, 3000, 7000] as const;
export const adLimit = 5;
export const adReward = 40;
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone:"Asia/Tehran" });
export const dayKey = () => dayFormat.format(new Date());

export function stageReward(level: number) {
  const stage = stages[level-1]!;
  if(stage.kind==="h") return 60;
  if(stage.kind==="d" || stage.raw.length>=29) return 40;
  return stage.kind==="s" || stage.raw.length>=24 ? 30 : 20;
}
export const cityBonus = 500;
export const starBonus = (level:number) => stages[level-1]!.mode==="gold" ? 30 : 10;

export function winStage(state:Progress, level:number, stars:number, tip=0):Progress {
  const previous = state.stars[level] ?? 0;
  const earned = { ...state.stars, [level]: Math.max(previous,stars) };
  const streak = !state.stars[10] ? 0 : previous ? state.streak : (state.streak+1)%5;
  const gold = stages[level-1]!.mode==="gold";
  const first = previous ? 0 : (gold?40:stageReward(level))+(state.stars[10] && streak===0?50:0)+(level%stagesPerCity===0?cityBonus:0);
  const extra = stars===3 && previous<3 ? starBonus(level) : 0;
  const tipped = tip>0 && !state.claimedTips.includes(level);
  return {...state,streak,stars:earned,trial:Math.max(0,state.trial-1),
    claimedTips:tipped?[...state.claimedTips,level]:state.claimedTips,
    ownedDecor:collection(decor,state.ownedDecor,earned),
    ownedTables:collection(tables,state.ownedTables,earned),
    coins:state.coins+first+extra+(tipped?15:0)};
}
export const gifts = [20,30,"hint",50,"glass",75,150] as const;
export function claimGift(s:Progress, day:string):Progress {
  if(s.loginDay===day)return s;
  const i=s.loginIndex%7, gift=gifts[i]!;
  return {...s,loginDay:day,loginIndex:i+1,coins:s.coins+(typeof gift==="number"?gift:0),
    hints:s.hints+Number(gift==="hint"),glasses:s.glasses+Number(gift==="glass")};
}
export function dailyStage(day:string) {
  const options=stages.flatMap((s,i)=>s.kind==="h"?[i+1]:[]);
  return options[Math.floor(Date.parse(day)/86400000)%options.length]!;
}
export const dailyReward = 75;
export function winDaily(s:Progress,day:string):Progress {
  return s.dailyDay===day?s:{...s,dailyDay:day,coins:s.coins+dailyReward,trial:Math.max(0,s.trial-1)};
}

export function equipSet(state: Progress, set: GlassSet): Progress {
  const owned = state.ownedGlassSets.includes(set);
  const cost = owned ? 0 : glassPrices[set];
  if (state.coins < cost) return state;
  return { ...state, coins: state.coins - cost, equippedGlassSet:set,
    ownedGlassSets: owned ? state.ownedGlassSets : [...state.ownedGlassSets, set] };
}

export const remainingAds = (state: Progress, day: string) =>
  state.adDay === day ? Math.max(0, adLimit - state.adsClaimed) : adLimit;

export function creditAd(state: Progress, day: string): Progress {
  const remaining = remainingAds(state, day);
  if (!remaining) return state;
  return { ...state, coins:state.coins + adReward, adDay:day, adsClaimed: adLimit - remaining + 1 };
}

export function equipCosmetic(state: Progress, item: Cosmetic): Progress {
  const [id,,,price,level] = item;
  if (level && !state.stars[level]) return state;
  const cost = [...state.ownedDecor, ...state.ownedTables].includes(id) ? 0 : price;
  if (cost > state.coins) return state;
  const coins = state.coins - cost;
  const accessory = decor.find(entry => entry[0] === id);
  if (accessory) return { ...state, coins, equippedDecor: accessory[0],
    ownedDecor: collection(decor, [...state.ownedDecor, accessory[0]], state.stars) };
  const table = tables.find(entry => entry[0] === id);
  if (!table) return state;
  return { ...state, coins, equippedTable: table[0],
    ownedTables: collection(tables, [...state.ownedTables, table[0]], state.stars) };
}

export const bundles = {
  starter:{glass:"cut",coins:500,table:undefined,decor:undefined,fa:"۵۰۰ سکه، لیوان تراش",en:"500 coins, cut glass"},
  tehran:{glass:"rose",coins:0,table:"mahogany",decor:"heart",fa:"لیوان رز، ماهونی، نی قلبی",en:"Rose glass, mahogany, heart straw"},
  isfahan:{glass:"mosaic",coins:0,table:"navy",decor:"turquoise",fa:"لیوان کاشی، میز نفتی، چتر فیروزه‌ای",en:"Mosaic glass, navy table, teal parasol"},
} as const;
export function grantBundle(s:Progress,id:keyof typeof bundles):Progress {
  const b=bundles[id];
  if(s.bundles.includes(id))return s;
  return {...s,coins:s.coins+b.coins,bundles:[...s.bundles,id],
    ownedGlassSets:[...new Set([...s.ownedGlassSets,b.glass])],
    ownedTables:b.table?[...new Set([...s.ownedTables,b.table])]:s.ownedTables,
    ownedDecor:b.decor?[...new Set([...s.ownedDecor,b.decor])]:s.ownedDecor};
}
