import { Capacitor, registerPlugin } from "@capacitor/core";
import { packs } from "./economy";
import type { CafeOffer } from "./services";
import type { Progress } from "./journey";

type Receipt = { id: string; token: string };
interface Billing {
  prices(): Promise<Record<string, string>>;
  pending(): Promise<{ receipts: Receipt[] }>;
  buy(options: { id: string }): Promise<Receipt | undefined>;
  consume(options: { token: string }): Promise<void>;
}

const billing = registerPlugin<Billing>("BazaarBilling");
export const hasBazaar = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("BazaarBilling");
const sku = (amount: number) => "coins_" + amount;

export async function bazaarOffers(): Promise<CafeOffer[]> {
  const prices = await billing.prices();
  return packs.flatMap(coinAmount => {
    const id = sku(coinAmount);
    const formattedPrice = prices[id]?.trim();
    const title = coinAmount.toLocaleString("fa-IR") + " سکه";
    return formattedPrice ? [{ id, coinAmount, formattedPrice, title, items: title }] : [];
  });
}

export function creditReceipt(state: Progress, receipt: Receipt): Progress {
  const amount = packs.find(value => sku(value) === receipt.id);
  if (!amount || !receipt.token) throw new Error("Invalid Bazaar receipt");
  if (state.bazaarTokens.includes(receipt.token)) return state;
  return { ...state, coins: state.coins + amount, bazaarTokens: [...state.bazaarTokens, receipt.token] };
}

// Never consume before the balance and token have been durably saved together.
// An interrupted consume is retried when the shop next queries inventory.
export async function deliverBazaar(save: (receipt: Receipt) => void, offer?: CafeOffer) {
  if (offer && (!offer.coinAmount || sku(offer.coinAmount) !== offer.id)) throw new Error("Invalid SKU");
  const receipts = offer ? [await billing.buy({ id: offer.id })] : (await billing.pending()).receipts;
  for (const receipt of receipts) {
    if (!receipt) return false;
    if (offer && receipt.id !== offer.id) throw new Error("Unexpected SKU");
    save(receipt);
    await billing.consume({ token: receipt.token }).catch(() => undefined);
  }
  return true;
}
