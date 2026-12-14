import { useRef } from "react";
import { cities, cityIndex, firstStage, stagesPerCity, totalStages } from "./journey";
import "./replay-stages.css";

const pageSize = 12;
const art = "/assets/cafegard/club/";
type Props = {
  fa: boolean;
  n: (v:number)=>string;
  city: (index:number)=>string;
  stars: Record<number,number>;
  selected: number;
  select: (level:number)=>void;
  busy: boolean;
  play: ()=>void;
};

export function ReplayStages({fa,n,city,stars,selected,select,busy,play}:Props) {
  const swipe = useRef<number | undefined>(undefined);
  const chapter = cityIndex(selected);
  const first = firstStage(chapter);
  const start = first + Math.floor((selected-first)/pageSize)*pageSize;
  const end = Math.min(start+pageSize,first+stagesPerCity);
  const cleared = Object.keys(stars).map(Number).filter(id=>id<=totalStages && stars[id]);
  const chapters = new Set(cleared.map(cityIndex));
  const previous = cleared.filter(id=>id<start).at(-1);
  const next = cleared.find(id=>id>=end);
  const stageLabel = fa?"مرحله ":"Level ";
  return <section className="replay-screen" aria-label={fa?"تکرار مراحل":"Replay stages"}>
    <div className="replay-window">
      <img src={art+cities[chapter]![2]+".webp"} alt=""/>
      <label>{city(chapter)} <span aria-hidden="true">⌄</span>
        <select value={chapter} aria-label={fa?"انتخاب فصل":"Choose chapter"}
          onChange={e=>select(cleared.find(id=>cityIndex(id)===Number(e.target.value))!)}>
          {cities.map(([, , id],i)=><option key={id+i} value={i} disabled={!chapters.has(i)}>
            {n(i+1)} · {city(i)}
          </option>)}
        </select>
      </label>
    </div>
    <div className="replay-grid" dir="ltr"
      onTouchStart={e=>{swipe.current=e.touches[0]?.clientX;}}
      onTouchEnd={e=>{
        const dx=(swipe.current??0)-e.changedTouches[0]!.clientX;
        const to=dx>0?next:previous;
        if(Math.abs(dx)>50 && to && !busy) select(to);
      }}>
      {Array.from({length:end-start},(_,i)=>{
        const id=start+i, score=stars[id]??0;
        return <button key={id} disabled={!score || busy} aria-pressed={id===selected}
          aria-label={stageLabel+n(id)+(score?" · "+n(score)+(fa?" ستاره":" stars"):fa?" · قفل":" · Locked")}
          onClick={()=>select(id)}>
          <span>{n(id)}</span>
          {score ? <span className="replay-stars">{[1,2,3].map(j=>
            <img key={j} src={art+"star.webp"} alt="" data-earned={j<=score}/>)}</span>
            : <img className="replay-lock" src={art+"lock.webp"} alt=""/>}
        </button>;
      })}
    </div>
    <footer dir="ltr">
      <button disabled={!previous || busy} aria-label={fa?"صفحه قبل":"Previous page"} onClick={()=>previous && select(previous)}>
        <img src={art+"back.webp"} alt=""/>
      </button>
      <button disabled={busy || !stars[selected]} onClick={play}>{fa?"بازی کن":"Play"}</button>
      <button disabled={!next || busy} aria-label={fa?"صفحه بعد":"Next page"} onClick={()=>next && select(next)}>
        <img src={art+"back.webp"} alt=""/>
      </button>
    </footer>
  </section>;
}
