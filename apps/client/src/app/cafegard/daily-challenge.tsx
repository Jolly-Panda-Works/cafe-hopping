import { useEffect, useState } from "react";
import { seconds } from "../../lab/rules";
import { challengeFor } from "./challenges";
import { dailyStage, dailyReward, dayKey } from "./economy";
import "./daily-challenge.css";

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone:"Asia/Tehran", hourCycle:"h23", hour:"2-digit", minute:"2-digit", second:"2-digit"
});
function timeLeft() {
  const elapsed = clock.format(new Date()).split(":").reduce((v,s)=>60*v+Number(s),0);
  return new Date((86400-elapsed)*1000).toISOString().slice(11,19);
}

type Props = {
  fa:boolean;
  n:(v:number)=>string;
  claimedDay:string;
  busy:boolean;
  play:(level:number)=>void;
};

export function DailyChallenge({fa,n,claimedDay,busy,play}:Props) {
  const [,refresh] = useState(0);
  useEffect(()=>{
    const timer=window.setInterval(()=>refresh(t=>t+1),1000);
    return ()=>window.clearInterval(timer);
  },[]);
  const today=dayKey();
  const level=dailyStage(today);
  const challenge=challengeFor(level);
  const done=claimedDay===today;
  const limit=n(Math.max(seconds,(challenge.par??0)*3));
  const count=n(challenge.cups.length-2);
  const objective=challenge.timed
    ? fa ? count+" رنگ رو در "+limit+" ثانیه مرتب کن." : "Sort "+count+" colors in "+limit+" seconds."
    : fa ? "هر کدوم از "+count+" رنگ رو توی یک لیوان جمع کن." : "Sort all "+count+" colors into separate glasses.";
  return <section className="daily-challenge">
    <img src="/assets/cafegard/club/daily.webp" alt=""/>
    <div>
      <h2>{done ? (fa?"چالش امروز رو بردی!":"Challenge complete!") : challenge.timed
        ? (fa?"ساعت شلوغی":"Rush hour") : (fa?"مرحلهٔ طلایی":"Golden stage")}</h2>
      <p>{done ? (fa?"جایزه به سکه‌هات اضافه شد.":"Your reward has been added.") : objective}</p>
      <strong><img alt="" src="/assets/cafegard/header/coin.webp"/>{n(dailyReward)+(fa?" سکه":" coins")}</strong>
      <small>{fa?"تا چالش بعدی":"Next challenge in"}</small>
      <bdi dir="ltr">{timeLeft().replace(/\d/g,d=>n(Number(d)))}</bdi>
    </div>
    <button disabled={busy || done} onClick={()=>{if(today===dayKey())play(level)}}>
      {done ? (fa?"دریافت شد ✓":"Claimed ✓") : (fa?"شروع چالش":"Start challenge")}
    </button>
  </section>;
}
