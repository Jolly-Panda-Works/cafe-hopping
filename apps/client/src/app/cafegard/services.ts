import type { GlassSet } from "./glass-test";

export type CafeOffer = {
  id: string;
  title: string;
  items: string;
  formattedPrice: string;
  bundle?: "starter" | "tehran" | "isfahan";
  coinAmount?: number;
  glassSet?: GlassSet;
  artwork?: "glass" | "bundle";
};

export type CafeServices = {
  rewardedCoins?: () => Promise<"earned" | "dismissed">;
  rewardedGlass?: () => Promise<"earned" | "dismissed">;
  buyGlassWithCoins?: (cost: number) => Promise<"purchased" | "insufficient">;
  getOffers?: () => Promise<CafeOffer[]>;
  purchase?: (id: string) => Promise<"purchased" | "cancelled">;
};

declare global {
  interface Window { cafeHoppingServices?: CafeServices }
}
