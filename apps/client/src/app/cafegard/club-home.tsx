import type { Progress } from "./journey";
import "./club-home.css";

type Props = {
  fa: boolean;
  n: (v:number)=>string;
  progress: Progress;
  busy: boolean;
  today: string;
  gift: number | "hint" | "glass";
  claim: ()=>void;
  daily: ()=>void;
  replay: ()=>void;
  upgrades: ()=>void;
  trial?: ()=>void;
  notice: string;
};

export function ClubHome({fa,n,progress,busy,today,gift,claim,daily,replay,upgrades,trial,notice}: Props) {
  const claimed = progress.loginDay === today;
  const completed = progress.dailyDay === today;
  const hasStars = Object.keys(progress.stars).length > 0;
  const giftName = typeof gift==="number" ? n(gift)+(fa?" سکه":" coins") :
    gift==="glass" ? (fa?"لیوان اضافه":"Extra glass") : (fa?"راهنما":"Hint");
  const rows = [
    {icon:"gift", title:fa?"هدیه روزانه":"Daily gift", action:claim, done:claimed,
      detail:claimed ? (fa?"دریافت شد":"Claimed") : giftName},
    {icon:"watch", title:fa?"چالش روزانه":"Daily challenge", action:daily, done:completed,
      detail:completed ? (fa?"انجام شد":"Completed") : (fa?"۷۵ سکه":"75 coins")},
    {icon:"ticket", title:fa?"تکرار مراحل":"Replay stages", action:replay, locked:!hasStars,
      detail:hasStars ? "" : (fa?"پس از برد اول":"After first win")},
  ];
  return <section className="club-home" aria-label={fa?"باشگاه کافه":"Café club"}>
    <img className="club-host" src="/assets/cafegard/club/host.webp" alt="" />
    <div className="club-content">
      <div className="club-streak" dir="ltr">
        <span className="club-cups" role="img" aria-label={n(progress.streak)+" / "+n(5)}>
          {Array.from({length:5},(_,i)=><i key={i} className="club-icon cup-icon" data-hot={i<progress.streak}/>)}
        </span>
        <span className="club-prize"><img src="/assets/cafegard/header/coin.webp" alt={fa?"سکه":"coins"}/>{n(50)}</span>
        <span className="club-streak-label">{fa?"برد متوالی":"Win streak"}</span>
      </div>
      {rows.map(row=><button type="button" className="club-row" key={row.icon}
        onClick={row.action} disabled={busy || row.done || row.locked}>
        <i className={"club-icon "+row.icon} aria-hidden="true"/>
        <span>{row.title}{row.detail && <small>{row.detail}</small>}</span>
        <b aria-hidden="true">{row.done?"✓":row.locked?"": "›"}</b>
      </button>)}
      <div className="club-links">
        <button disabled={busy} onClick={upgrades}>{fa?"ارتقای کافه":"Upgrade café"}</button>
        {trial && <button disabled={busy || !!progress.trial} onClick={trial}>▶ {fa?"لیوان ویژه":"Try stemware"} {progress.trial?n(progress.trial):""}</button>}
        {notice && <small role="status">{notice}</small>}
      </div>
    </div>
  </section>;
}
