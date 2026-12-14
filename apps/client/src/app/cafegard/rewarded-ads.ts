import { Capacitor, registerPlugin } from "@capacitor/core";
import type { CafeServices } from "./services";

interface RewardedPlugin {
  show(): Promise<{ earned: boolean }>;
}

if (typeof window !== "undefined" && Capacitor.getPlatform() === "android"
    && Capacitor.isPluginAvailable("CafeRewardedAds")) {
  const ads = registerPlugin<RewardedPlugin>("CafeRewardedAds");
  const show: NonNullable<CafeServices["rewardedCoins"]> = async () => {
    const result = await ads.show();
    return result.earned === true ? "earned" : "dismissed";
  };
  const services = window.cafeHoppingServices ??= {};
  services.rewardedCoins ??= show;
  services.rewardedGlass ??= show;
}
