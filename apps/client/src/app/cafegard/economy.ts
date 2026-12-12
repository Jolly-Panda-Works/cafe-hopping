import type { GlassSet } from "./glass-test";
import type { Progress } from "./journey";
import { waterLevels } from "@/modules/home/mini-games/color-sort/server/water-levels";

export const glassPrices: Record<GlassSet,number> = {
  classic: 0, tea: 500, cut: 900, flute: 450, octagon: 600, mosaic: 1200,
  rose: 850, double: 750, vintage: 1500, hammered: 950,
};
export const packs = [500, 1200, 3000, 7000] as const;
export const adLimit = 5;
export const adReward = 50;
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone:"Asia/Tehran" });
export const dayKey = () => dayFormat.format(new Date());

export function stageReward(level: number) {
  const { visibility, layout } = waterLevels[(level - 1) % waterLevels.length]!;
  const tubes = layout.split(" ");
  const boundaries = tubes.reduce((sum, tube) => sum + [...tube].filter((c,i) => i > 0 && c !== tube[i-1]).length, 0);
  const score = boundaries + tubes.length + { simple:0, "model-1":4, "model-2":8 }[visibility];
  return score < 14 ? 50 : score < 23 ? 75 : 100;
}

export function winStage(state: Progress, level: number, stars: number): Progress {
  const previous = state.stars[level] ?? 0;
  return { ...state, coins: state.coins + (previous ? 0 : stageReward(level)),
    stars: { ...state.stars, [level]: Math.max(previous, stars) } };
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
