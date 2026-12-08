export type CafeOffer = {
  id: string;
  title: string;
  items: string;
  formattedPrice: string;
  artwork?: "glass" | "bundle";
};

export type CafeServices = {
  rewardedGlass?: () => Promise<"earned" | "dismissed">;
  buyGlassWithCoins?: (cost: number) => Promise<"purchased" | "insufficient">;
  getOffers?: () => Promise<CafeOffer[]>;
  purchase?: (id: string) => Promise<"purchased" | "cancelled">;
};

declare global {
  interface Window { cafeHoppingServices?: CafeServices }
}
