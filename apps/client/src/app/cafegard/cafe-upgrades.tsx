import { reactToTap } from "./lobby-reactions";
import { useRef, useState, type ReactNode } from "react";
import type {Progress} from "./journey";
import "./cafe-upgrades.css";

const art="/assets/cafegard/club/";
export const improvements = [
  ["لوستر","Lamp","لوستر کهربایی","Amber lamp","لوستر فیروزه‌ای","Turquoise lamp",700],
  ["گل","Flowers","گل‌های صورتی","Pink bouquet","گل‌های بنفش","Violet bouquet",300],
  ["مبل","Sofa","مبل سبز","Teal sofa","مبل زرشکی","Burgundy sofa",1200],
  ["پرده","Drapes","پردهٔ سبز","Teal curtains","پردهٔ یاقوتی","Ruby curtains",900],
  ["قهوه‌ساز","Espresso","قهوه‌ساز کلاسیک","Classic espresso machine","قهوه‌ساز برنجی","Brass espresso machine",1800],
  ["کاشی","Tiles","کاشی لاجوردی","Blue tiles","کاشی یشمی","Jade tiles",600],
] as const;

export function roomMask(p:Progress,id:string) {
  const owned=p.upgrades[id]??0;
  return (p.equippedRoom[id]??owned)&owned;
}
export function equipRoom(p:Progress,id:string,index:number,alternate:boolean):Progress {
  const bit=1<<index;
  const owned=p.upgrades[id]??0;
  const cost=alternate && !(owned&bit) ? improvements[index]![6] : 0;
  if(p.coins<cost)return p;
  const current=roomMask(p,id);
  return {...p,coins:p.coins-cost,upgrades:{...p.upgrades,[id]:alternate?owned|bit:owned},
    equippedRoom:{...p.equippedRoom,[id]:alternate?current|bit:current&~bit}};
}

// Anchor, touch area and camera magnification in the lobby's 450-unit coordinate system.
const areas = [
  [197,94,116,94,2.4], [380,412,132,147,2.05], [253,356,220,105,1.58],
  [205,218,87,142,2], [87,246,74,78,2.65], [49,52,98,93,2.5],
] as const;

export function UpgradeMenu({fa,progress,id,n,buy,busy,preview}:{
  fa:boolean;progress:Progress;id:string;n:(x:number)=>string;buy:(i:number,alt:boolean,cost:number)=>void;
  busy:boolean;preview:(mask:number)=>ReactNode;
}){
  const mask=roomMask(progress,id);
  const [focus,setFocus]=useState<number|null>(null);
  const [alt,setAlt]=useState(false);
  const [shift,setShift]=useState(0);
  const drag=useRef<{x:number,id:number}|null>(null);
  const tab=focus??0;
  const bit=1<<tab;
  const active=!!(mask&bit);
  const owned=!!((progress.upgrades[id]??0)&bit);
  const item=improvements[tab]!;
  const cost=alt && !owned?item[6]:0;
  const coin="/assets/cafegard/header/coin.webp";
  const [x,y,,,zoom]=areas[tab]!;
  const dx=Math.min(0,Math.max(1-zoom,.5-zoom*x/450))*100;
  const centerY=y;
  const close=()=>{setFocus(null);drag.current=null;setShift(0)};
  return <section className="upgrade-screen" onKeyDown={e=>{if(e.key==="Escape")close()}}>
    <div className="room-camera" style={{
      width:(focus===null?100:zoom*100)+"%",
      left:(focus===null?0:dx)+"%",
      top:focus===null?"var(--room-top)":"calc(28cqh - "+centerY*zoom/4.5+"cqw)"
    }}>
      {preview(focus===null?mask:alt?mask|bit:mask&~bit)}
    </div>
    <div className="room-markers" aria-hidden={focus!==null}>
      {areas.map(([cx,cy,w,h],i)=>
        <button key={i} className="room-target" data-item={i} aria-label={improvements[i]![fa?0:1]}
          style={{left:cx/4.5+"%",top:cy/4.5+"cqw",width:w/4.5+"%",height:h/4.5+"cqw"}}
          onClick={()=>{setAlt(!!(mask&(1<<i)));setFocus(i)}}><i/></button>)}
    </div>
    {focus!==null && <button className="room-dismiss" aria-label={fa?"نمای کامل":"Zoom out"} onClick={close}/>}
    <div className="room-drawer" aria-hidden={focus===null}>
      <button className="room-close" disabled={focus===null} onClick={close} aria-label={fa?"بستن":"Close"}>×</button>
      <div className="room-strip" dir="ltr"
        onPointerDown={e=>{if(e.isPrimary && !e.button)drag.current={x:e.clientX,id:e.pointerId}}}
        onPointerMove={e=>{
          const d=drag.current;
          if(!d || d.id!==e.pointerId)return;
          const delta=e.clientX-d.x;
          if(Math.abs(delta)<5 && !shift)return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setShift(Math.min(1,Math.max(-1,delta/e.currentTarget.clientWidth*3)));
        }}
        onPointerUp={e=>{
          if(drag.current?.id!==e.pointerId)return;
          const delta=e.clientX-drag.current.x;
          if(Math.abs(delta)>e.currentTarget.clientWidth*.1)setAlt(delta<0);
          drag.current=null;setShift(0);
        }}
        onPointerCancel={()=>{drag.current=null;setShift(0)}}
        onPointerLeave={()=>{if(!shift)drag.current=null}}
        onKeyDown={e=>{if(e.key==="ArrowRight"||e.key==="ArrowLeft")setAlt(e.key==="ArrowRight")}}>
        <div style={{transform:"translateX("+( (alt?-17:17)+shift*25)+"%)",transition:shift?"none":undefined}}>
          {[false,true].map(second=><button key={Number(second)} aria-pressed={alt===second} disabled={busy||focus===null}
            aria-label={String(item[(second?4:2)+(fa?0:1)])} onClick={()=>setAlt(second)}>
            <img draggable={false} alt="" src={art+((second?"upgrade-":"original-")+tab)+".webp"}/>
            {active===second?<b>✓</b>:second&&!owned?<span>{n(item[6])}<img src={coin} alt=""/></span>:<span>{fa?"دارم":"Owned"}</span>}
          </button>)}
        </div>
      </div>
      <button className="upgrade-buy" disabled={busy||focus===null||alt===active} onClick={()=>buy(tab,alt,cost)}>
        {alt===active?(fa?"✓ فعال":"✓ Active"):cost?<>{fa?"خرید":"Buy"} {n(cost)}<img src={coin} alt={fa?"سکه":"coins"}/></>:fa?"انتخاب":"Equip"}
      </button>
    </div>
  </section>;
}

// The two room paintings share a 450 x 1000 coordinate system.
// Keep the foreground props independent of every upholstery combination.
const surfaces = [
  [5,"M0 174L29 168Q76 187 107 252L69 262L68 288L0 279Z"],
  [3,"M149 456L155 303L194 78L348 18Q277 157 265 258L228 379L232 455Z"],
  [2,"M124 526Q125 460 169 458L450 449V624Q328 571 132 570L138 539Z"]
] as const;

export function InteriorDetails({mask,id,hideVase=false}:{mask:number;id:string;hideVase?:boolean}) {
  const prop=(i:number)=>art+((mask&(1<<i))?"upgrade-":"original-")+i+".webp";
  return <g transform="translate(0 -156)">
    {surfaces.map(([i,path])=>!(mask&(1<<i))?null:<g key={i}>
      <clipPath id={id+i}><path d={path}/></clipPath>
      <image href={art+"interior.webp"} width="450" height="625" preserveAspectRatio="none" clipPath={"url(#"+id+i+")"}/>
    </g>)}
    <defs>
      <radialGradient id={id+"light"}>
        <stop stopColor="#ffba44" stopOpacity=".4"/><stop offset="1" stopColor="#ffa22c" stopOpacity="0"/>
      </radialGradient>
      <radialGradient id={id+"shade"}>
        <stop stopOpacity=".8"/><stop offset="1" stopOpacity="0"/>
      </radialGradient>
    </defs>
    <g className={hideVase?"react-lamp":undefined}>
    <path d="M197 85V166" stroke="#43210e" strokeWidth="4"/>
    <path d="M197 85V166" stroke="#dd9c47" strokeWidth="2" strokeDasharray="2 4"/>
    <ellipse cx="197" cy="279" rx="98" ry="76" fill={"url(#"+id+"light)"}/>
    <image href={prop(0)} x="118" y={mask&1?153:143} width="158" height="158"/>
    </g>
    {hideVase && <rect x="134" y="156" width="126" height="152" fill="transparent"
      pointerEvents="all" cursor="pointer" onClick={e=>reactToTap(e.currentTarget.parentElement!,"lamp")}/>}
    {/* Back bar in the original lobby's 450-unit coordinate system. */}
    <linearGradient id={id+"barFade"}>
      <stop stopColor="white" stopOpacity="0"/>
      <stop offset=".13" stopColor="white"/>
      <stop offset=".91" stopColor="white"/>
      <stop offset="1" stopColor="white" stopOpacity="0"/>
    </linearGradient>
    <linearGradient id={id+"shelfFade"} x2="0" y2="1">
      <stop stopColor="black"/>
      <stop offset="1" stopColor="black" stopOpacity="0"/>
    </linearGradient>
    <mask id={id+"counter"} maskUnits="userSpaceOnUse" x="41" y="353" width="88" height="90">
      <path d="M41 371L52 361L101 354L129 354V443H41Z" fill={"url(#"+id+"barFade)"}/>
      <rect x="41" y="354" width="88" height="14" fill={"url(#"+id+"shelfFade)"}/>
    </mask>
    <image href={art+(mask&16?"espresso-1.webp":"espresso-0.webp")}
      x="40.17" y="352.17" width="89.9" height="93.78" preserveAspectRatio="none"
      mask={"url(#"+id+"counter)"}/>
    {!hideVase && <>
    <ellipse cx="384" cy="627" rx="49" ry="11" fill={"url(#"+id+"shade)"}/>
    <image href={prop(1)} x="313" y={mask&2?492:490} width="142" height="142"/>
    </>}
  </g>;
}
