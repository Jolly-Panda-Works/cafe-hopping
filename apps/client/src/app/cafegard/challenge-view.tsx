import { GlassSeal } from "./glass-seal";
import type { GlassSet } from "./glass-test";
import { lock, type Board } from "../../lab/rules";
import "./challenge.css";

export function Objective({board:b,fa,n,left}:{board:Board;fa:boolean;n:(v:number)=>string;left:number}) {
  const count = n(Math.max(0,3-b.moves));
  const shade:Record<string,string> = fa ? {R:"قرمز",B:"آبی",G:"سبز",Y:"زرد",P:"بنفش",O:"نارنجی",C:"فیروزه‌ای",K:"صورتی"} :
    {R:"Red",B:"Blue",G:"Green",Y:"Yellow",P:"Purple",O:"Orange",C:"Turquoise",K:"Pink"};
  const request = b.order && (b.tip===null ? (fa?"اول آماده کن · ":"Serve first · ")+
    [...b.order.slice(b.delivered??0)].map(c=>shade[c]).join(fa?" ← ":" → ")+(fa?" · ۱۵ سکه":" · 15 coins") :
    b.tip ? (fa?"۱۵ سکه انعام با برد مرحله":"15 coin tip on victory") : (fa?"انعام از دست رفت؛ ادامه بده":"Tip missed. Keep going."));
  const text:Partial<Record<Board["mode"],string[]>> = {
    hidden:["با برداشتن لایهٔ بالا، رنگ زیر آن آشکار می‌شود.","Pour to reveal hidden layers."],
    fixed:["لیوان ثابت را هم پر کن؛ نمی‌توانی از آن بریزی.","Fill the fixed glass. It cannot pour."],
    ring:["همه را مرتب کن و آبی را در لیوان نورانی بریز.","Sort all drinks. Finish blue in the glowing glass."],
    ice:[count+" حرکت تا شکستن یخ",count+" moves to break the ice"],
    cloth:[count+" حرکت تا برداشتن پارچه",count+" moves to lift the cloth"],
    lid:["لیوان نشان‌دار را کامل کن تا درپوش باز شود.","Complete the marked glass to lift the lid."],
    key:["شربت آبیِ کلیددار را بریز تا قفل باز شود.","Pour the blue layer holding the key to unlock."],
    gold:["تا حرکت "+n(b.par!)+" برنده شو · ۶۰ سکه · حرکت "+n(b.moves),"Win in "+n(b.par!)+" moves for 60 · "+n(b.moves)],
  };
  const unlocked = ["cloth","ice","key","lid"].includes(b.mode) && !lock(b,2);
  const rule = unlocked ? (fa?"لیوان آزاد شد!":"Unlocked!") : text[b.mode]?.[fa?0:1];
  if (!rule && !request && !b.timed) return null;
  return <div className="stage-objective" data-mode={b.mode} role="status">
    {rule}
    {request && <div><img className="stage-host" alt="" src="/assets/cafegard/scenes/barista-win.webp"/>{request}</div>}
    {b.timed && <div role="timer">{n(left)} {fa?"ثانیه":"seconds"}</div>}
  </div>;
}

export function ChallengeArt({board:b,i,fa,set}:{board:Board;i:number;fa:boolean;set:GlassSet}) {
  const seal = lock(b,i);
  const target = b.mode==="ring" && i===b.target;
  const marked = b.mode==="lid" && i===1 && lock(b,2);
  return <>
    {target && <span className="stage-blue"/>}
    {marked && <span className="stage-mark">{fa?"هدف":"Target"}</span>}
    {b.mode==="fixed" && i===b.target && <span className="stage-base"/>}
    {b.mode==="key" && !i && !b.key && <span className="stage-key"/>}
    {seal && <GlassSeal set={set} seal={seal} turn={b.moves}/>}
  </>;
}
