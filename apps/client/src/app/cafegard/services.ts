export type CafeOffer = { id: string; title: string; items: string; formattedPrice: string };

export type CafeServices = {
  rewardedGlass?: () => Promise<"earned" | "dismissed">;
  getOffers?: () => Promise<CafeOffer[]>;
  purchase?: (id: string) => Promise<"purchased" | "cancelled">;
};

declare global {
  interface Window { cafeHoppingServices?: CafeServices }
}
