import "./game-header.css";

const art = "/assets/cafegard/header";
export const headerImages = ["settings", "back", "coin", "plus"].map(name => art + "/" + name + ".webp");
const tabs = [
  ["glasses", "لیوان‌ها", "Glasses"],
  ["decor", "تزئینات", "Decor"],
  ["tables", "میزها", "Tables"],
  ["coins", "سکه‌ها", "Coins"],
] as const;
export type ShopTab = typeof tabs[number][0];

type Props = {
  fa: boolean;
  title?: string;
  balance: string;
  actionLabel: string;
  walletLabel: string;
  disabled: boolean;
  back?: boolean;
  tab?: ShopTab;
  onAction: () => void;
  onCoins?: () => void;
  onTab: (tab: ShopTab) => void;
};

export function GameHeader({ back, fa, title, balance, actionLabel, walletLabel, disabled, tab, onAction, onCoins, onTab }: Props) {
  return (
    <header className="game-header">
      <div className="game-header-row" dir="ltr">
        <button type="button" disabled={disabled} onClick={onAction} aria-label={actionLabel}>
          <img src={back ? "/assets/cafegard/club/back.webp" : art + (tab ? "/back.webp" : "/settings.webp")} alt="" />
        </button>
        {title && <strong dir={fa ? "rtl" : "ltr"}>{title}</strong>}
        <button type="button" className="game-balance" aria-label={walletLabel}
          disabled={!onCoins || disabled || tab === "coins"} onClick={onCoins}>
          <img src={art + "/coin.webp"} alt="" />
          <bdi style={{ fontSize: Math.min(4.5, 23 / balance.length) + "cqw" }}>{balance}</bdi>
          {onCoins && <img src={art + "/plus.webp"} alt="" />}
        </button>
      </div>
      {tab && <nav aria-label={title}>
        {tabs.map(([key, persian, english]) => (
          <button type="button" key={key} disabled={disabled} aria-pressed={tab === key}
            onClick={() => onTab(key)}>{fa ? persian : english}</button>
        ))}
      </nav>}
    </header>
  );
}
