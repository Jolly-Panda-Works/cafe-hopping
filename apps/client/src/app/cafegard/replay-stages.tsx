import { useLayoutEffect, useRef } from "react";
import { cities, cityIndex, firstStage, stagesPerCity, totalStages } from "./journey";
import "./replay-stages.css";

// Split the last fourteen stages to avoid a nearly empty final page.
function pageFor(level:number) {
  const first=firstStage(cityIndex(level));
  const tail=first+stagesPerCity-14;
  if(level<tail) return {start:first+Math.floor((level-first)/12)*12,count:12};
  return level<tail+8 ? {start:tail,count:8} : {start:tail+8,count:6};
}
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

  const chapter = cityIndex(selected);
  const {start,count}=pageFor(selected);
  const end=start+count;
  const cleared = Object.keys(stars).map(Number).filter(id=>id<=totalStages && stars[id]);

  const previous = cleared.filter(id=>id<start).at(-1);
  const next = cleared.find(id=>id>=end);
  const stageLabel = fa?"مرحله ":"Level ";
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{id:number,x:number,offset:number}|null>(null);
  const last = useRef(start);
  const offset = useRef(0);

  function settle(direction:number) {
    const el = track.current!;
    const distance = direction * el.clientWidth + offset.current;
    el.style.transform = "";
    offset.current = 0;
    if (distance && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.animate([{transform:"translateX("+distance+"px)"},{transform:"translateX(0)"}],
        {duration:300,easing:"cubic-bezier(.2,.72,.24,1)"});
    }
  }
  useLayoutEffect(()=>{
    settle(Math.sign(start-last.current));
    last.current=start;
  },[start]);

  function grid(level:number, position:number) {
    const {start:page,count}=pageFor(level);
    return <div data-count={count} key={page} className="replay-grid" dir="ltr" aria-hidden={position!==0}
      style={{left:position*100+"%"}}>
      {Array.from({length:count},(_,i)=>{
        const id=page+i, score=stars[id]??0;
        return <button key={id} disabled={!score || busy} tabIndex={position===0?0:-1} aria-pressed={id===selected}
          aria-label={stageLabel+n(id)+(score?" · "+n(score)+(fa?" ستاره":" stars"):fa?" · قفل":" · Locked")}
          onClick={()=>select(id)}>
          <span>{n(id)}</span>
          {score ? <span className="replay-stars">{[1,2,3].map(j=>
            <img key={j} src={art+"star.webp"} alt="" data-earned={j<=score}/>)}</span>
            : <img className="replay-lock" src={art+"lock.webp"} alt=""/>}
        </button>;
      })}
    </div>;
  }
  return <section className="replay-screen" aria-label={fa?"تکرار مراحل":"Replay stages"}
    onPointerDown={e=>{
      if(busy || !e.isPrimary || e.button!==0 || (e.target as Element).closest("footer")) return;
      drag.current={id:e.pointerId,x:e.clientX,offset:0};
    }}
    onPointerMove={e=>{
      const d=drag.current;
      if(!d || d.id!==e.pointerId) return;
      const dx=e.clientX-d.x;
      if(!d.offset && Math.abs(dx)<6) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const el=track.current!;
      el.getAnimations().forEach(a=>a.cancel());
      const limit=el.clientWidth;
      d.offset=offset.current=Math.max(-limit,Math.min(limit,dx))*((dx<0?next:previous)?1:.12);
      el.style.transform="translateX("+d.offset+"px)";
    }}
    onPointerUp={e=>{
      const d=drag.current;
      if(!d || d.id!==e.pointerId) return;
      drag.current=null;
      const target=d.offset<0?next:previous;
      if(target && !busy && Math.abs(d.offset)>e.currentTarget.clientWidth*.13) select(target);
      else settle(0);
    }}
    onPointerCancel={()=>{drag.current=null;settle(0)}}
    onPointerLeave={()=>{if(!drag.current?.offset) drag.current=null}}>
    <div className="replay-window">
      <img key={chapter} draggable={false} src={art+cities[chapter]![2]+".webp"} alt=""/>
      <span aria-live="polite">{city(chapter)}</span>
    </div>
    <div className="replay-viewport">
      <div ref={track} className="replay-track">
        {previous && grid(previous,-1)}
        {grid(selected,0)}
        {next && grid(next,1)}
      </div>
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
