import { gifts } from "./economy";
import type { Progress } from "./journey";
import "./daily-gifts.css";

type Props = {
  fa: boolean;
  n: (v: number) => string;
  progress: Pick<Progress, "loginDay" | "loginIndex">;
  today: string;
  busy: boolean;
  claim: () => void;
};

export function DailyGifts({ fa, n, progress, today, busy, claim }: Props) {
  const claimed = progress.loginDay === today;
  // Leave the completed seventh card visible until the next Tehran day.
  const count = claimed ? progress.loginIndex : progress.loginIndex % gifts.length;
  return <section className="daily-gifts" aria-label={fa ? "هدیه روزانه" : "Daily gift"}>
    <img className="gift-scene" src="/assets/cafegard/club/treasure.webp" alt="" />
    <ol className="gift-week" dir="ltr">
      {gifts.map((gift, i) => {
        const done = i < count;
        const current = i === count && !claimed;
        const day = (fa ? "روز " : "Day ") + n(i + 1);
        const name = typeof gift === "number" ? n(gift) + (fa ? " سکه" : " coins") :
          gift === "hint" ? (fa ? "راهنما" : "Hint") : (fa ? "لیوان اضافه" : "Extra glass");
        const icon = i === gifts.length - 1 ? "chest" : typeof gift === "number" ? "coins" : gift;
        return <li key={i} className="gift-day" aria-current={current ? "date" : undefined}
          aria-label={[day, name, done ? (fa ? "دریافت شد" : "Claimed") : ""].filter(Boolean).join(" · ")}>
          <span dir={fa ? "rtl" : "ltr"}>{day}</span>
          <i className={"gift-art gift-" + icon} aria-hidden="true" />
          <span className="gift-value">{typeof gift === "number" ? n(gift) : name}</span>
          {done && <img className="gift-check" src="/assets/cafegard/shop/controls/equipped.webp" alt=""/>}
        </li>;
      })}
    </ol>
    <button className="gift-claim" disabled={busy || claimed} onClick={claim} aria-live="polite">
      {claimed ? (fa ? "هدیه امروز دریافت شد" : "Claimed today") : (fa ? "دریافت" : "Claim")}
    </button>
  </section>;
}
