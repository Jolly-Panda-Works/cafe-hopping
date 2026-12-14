import { lock, type Board } from "../../lab/rules";
import "./challenge.css";

export function Objective({board:b,fa,n,left}:{board:Board;fa:boolean;n:(v:number)=>string;left:number}) {
  const count = n(Math.max(0,3-b.moves));
  const text = {
    fixed:["لیوان ثابت را هم پر کن؛ نمی‌توانی از آن بریزی.","Fill the fixed glass. It cannot pour."],
    ring:["همه را مرتب کن و آبی را در لیوان نورانی بریز.","Sort all drinks. Finish blue in the glowing glass."],
    ice:[count+" حرکت تا شکستن یخ",count+" moves to break the ice"],
    cloth:[count+" حرکت تا برداشتن پارچه",count+" moves to lift the cloth"],
    lid:["لیوان نشان‌دار را کامل کن تا درپوش باز شود.","Complete the marked glass to lift the lid."],
    key:["شربت آبیِ کلیددار را بریز تا قفل باز شود.","Pour the blue layer holding the key to unlock."],
    rush:[n(left)+" ثانیه · همه را مرتب کن",n(left)+"s · Sort all drinks"],
    gold:["تا حرکت ۵ برنده شو · ۶۰ سکه بیشتر · حرکت "+n(b.moves),"Win in 5 moves for 60 extra coins · "+n(b.moves)],
    order:[b.tip === null ? "قرمز را اول کامل کن · ۱۵ سکه انعام" : b.tip ? "۱۵ سکه انعام با برد مرحله" : "سفارش از دست رفت؛ مرحله را تمام کن.",
      b.tip === null ? "Finish red first for a 15 coin tip" : b.tip ? "15 coin tip on victory" : "Tip missed. Finish the stage."],
  }[b.mode as import("./challenges").Challenge["mode"]];
  const unlocked = ["cloth","ice","key","lid"].includes(b.mode) && !lock(b,2);
  return <div className="stage-objective" data-mode={b.mode} role="status">
    {unlocked ? fa ? "لیوان آزاد شد! رنگ‌ها را مرتب کن." : "Unlocked! Sort the drinks." : text[fa?0:1]}
  </div>;
}

export function ChallengeArt({board:b,i,fa}:{board:Board;i:number;fa:boolean}) {
  const seal = lock(b,i);
  const target = b.mode==="ring" && i===4;
  const marked = b.mode==="lid" && i===1 && lock(b,2);
  return <>
    {target && <span className="stage-blue"/>}
    {marked && <span className="stage-mark">{fa?"هدف":"Target"}</span>}
    {b.mode==="fixed" && i===4 && <span className="stage-base"/>}
    {b.mode==="key" && !i && !b.key && <span className="stage-key"/>}
    {seal && <span className="stage-seal" data-seal={seal} data-turn={b.moves}/>}
  </>;
}
